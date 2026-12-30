import { env, introspectWorkflow, reset, runInDurableObject } from "cloudflare:test";
import { exports } from "cloudflare:workers";
import { drizzle } from "drizzle-orm/durable-sqlite";
import { beforeEach, describe, expect, type MockInstance, test, vi } from "vitest";
import type { OpenedPage } from "../source-worker/opened-page";
import { mockCreateShopIdentifierOk } from "./anthropic/create-shop-identifier/create-shop-identifier.mock";
import type { SearchAnswer } from "./domain/search-answer";
import { catalogTables } from "./durable-object/catalog-tables";
import type { StartedSearch } from "./durable-object/find-unfinished-search";
import { getCatalogDurableObject } from "./durable-object/get-catalog-durable-object";
import { abortCatalogDurableObject } from "./testing/abort-catalog-durable-object";
import { callTool } from "./testing/answer-as-ai";
import { countRows } from "./testing/count-rows";
import {
  createResearchAi,
  readDishes,
  type ResearchAi,
  type WrittenDish,
} from "./testing/create-research-ai";
import { enableMenuResearch } from "./testing/enable-menu-research";
import { readContentHash, registerMenu } from "./testing/register-menu";
import { seedShop } from "./testing/seed-shop";
import {
  type ServedPage,
  type ServedPages,
  servePages,
  statusFailure,
} from "./testing/serve-pages";
import { html, serveSites, type Site, status } from "./testing/serve-sites";
import { watchBackgroundWork } from "./testing/watch-background-work";

describe("公式のサイトからの、表の調べもの", () => {
  let pages: ServedPages;
  let ai: ResearchAi;
  let site: Site;
  let openSpy: ReturnType<typeof servePages>;
  let logSpy: MockInstance<typeof console.error>;
  beforeEach(async () => {
    await reset();
    vi.useFakeTimers({ toFake: ["Date"], now: noonInJapan });
    logSpy = vi.spyOn(console, "error").mockReturnValue();
    const disable = enableMenuResearch();
    pages = createPages();
    openSpy = servePages(pages);
    ai = createResearchAi(choosingItems());
    site = {};
    serveSites(site, (request) => ai.think(request));
    return () => {
      disable();
      vi.useRealTimers();
    };
  });

  describe("値の無い店を聞かれたとき", () => {
    beforeEach(() => seedShop({ name: "見本食堂", domains: ["sample.example"] }));

    test("調べ終わるまで pending を返し、終われば、読んだ値と、一覧のページを出どころに返すこと", async () => {
      const finish = await watchBackgroundWork();
      expect(await search()).toEqual(pending);
      await finish();
      expect(await search()).toMatchObject({
        ...found(620),
        source: { shop: "見本食堂", url: `${origin}/list` },
        stale: false,
        working: false,
      });
      expect(await search("見本うどん")).toMatchObject(found(500));
    });

    test("表がどのページから来たかと使った量を残し、途中の結果を残さないこと", async () => {
      await research();
      expect(await countRows()).toMatchObject({
        searches: 1,
        search_findings: 1,
        search_misses: 0,
        search_pages: 0,
        search_page_readings: 0,
        search_rows: 0,
        search_rejected_rows: 0,
        menus: 1,
        menu_items: 2,
        menu_pages: 3,
        checks: 1,
        check_confirmations: 1,
        ai_calls: 5,
        ai_call_usages: 5,
        search_ai_calls: 5,
      });
      expect(await listPurposes()).toEqual([
        "find_first_menu",
        "find_first_menu",
        "find_first_menu",
        "find_first_menu",
        "read_first_menu",
      ]);
    });

    test("9回同時に聞かれても、始める調べものは1つだけであること", async () => {
      const finish = await watchBackgroundWork();
      const answers = await Promise.all(Array.from({ length: 9 }, () => search()));
      expect(answers).toEqual(answers.map(() => pending));
      await finish();
      expect(await countRows()).toMatchObject({ searches: 1, menus: 1 });
    });

    test("AI には、正式な店名とドメインだけを渡し、聞かれた言葉を渡さないこと", async () => {
      await research("聞かれた品");
      expect(JSON.stringify(ai.requests)).not.toContain("聞かれた品");
      expect(JSON.stringify(ai.requests)).not.toContain("test-key");
    });

    test("公表が無ければ not_published を返し、1日待ってから調べ直すこと", async () => {
      ai.turns = [[callTool("finish", { result: "not_published" })]];
      expect(await research()).toEqual(missed("not_published", 1));
      vi.advanceTimersByTime(day - 1);
      expect(await search()).toMatchObject({ reason: "not_published" });
      vi.advanceTimersByTime(1);
      ai.turns = choosingItems();
      expect(await research()).toMatchObject(found(620));
      expect(await countRows()).toMatchObject({ searches: 2 });
    });

    test("AI の口が断られたら、1日待たせ、開発者に知らせる種類だけをログに残すこと", async () => {
      site["https://api.anthropic.com/v1/messages"] = status(401);
      serveSites(site, () => {
        throw new Error("見本食堂 を調べられない");
      });
      expect(await research()).toEqual(failed("source_error", day / 1000));
      expect(JSON.stringify(logSpy.mock.calls)).not.toMatch(/見本|sample\.example/u);
    });

    test("選んだページのどれも開けなければ source_error を返すこと", async () => {
      pages[`${origin}/item/1`] = { failure: statusFailure(503) };
      pages[`${origin}/item/2`] = { failure: statusFailure(503) };
      expect(await research()).toEqual(failed("source_error", day / 1000));
    });

    test("読んだ行を1つも確かめられなければ value_rejected を返し、1日、30日と待ってから調べ直すこと", async () => {
      ai.read = () => [{ name: "見本丼", kcal: "999" }];
      expect(await research()).toMatchObject({ reason: "value_rejected", retryAfterSeconds: null });
      vi.advanceTimersByTime(day - 1);
      expect(await search()).toMatchObject({ reason: "value_rejected" });
      vi.advanceTimersByTime(1);
      expect(await research()).toMatchObject({ reason: "value_rejected", retryAfterSeconds: null });
      vi.advanceTimersByTime(30 * day - 1);
      expect(await search()).toMatchObject({ reason: "value_rejected" });
      expect(await countRows()).toMatchObject({ searches: 2 });
      ai.read = readDishes;
      vi.advanceTimersByTime(1);
      expect(await research()).toMatchObject(found(620));
    });

    test("ページを開く Worker が1回だけ落ちたら、やり直して読むこと", async () => {
      openSpy.mockRejectedValueOnce(new Error("見本食堂 を開けない"));
      expect(await research()).toMatchObject(found(620));
      expect(JSON.stringify(logSpy.mock.calls)).not.toMatch(/見本|sample\.example/u);
    });

    test("やり直しても落ちるなら、source_error と記録し、途中の結果を消すこと", async () => {
      openSpy.mockRejectedValue(new Error("見本食堂 を開けない"));
      expect(await research()).toEqual(failed("source_error", day / 1000));
      expect(await countRows()).toMatchObject({ search_misses: 1, search_pages: 0, menus: 0 });
    });
  });

  describe("選んだページを読むとき", () => {
    beforeEach(() => seedShop({ name: "見本食堂", domains: ["sample.example"] }));

    test("ページと合わない行は、1度だけ書き直させて、合った値を使うこと", async () => {
      ai.read = (lines, isCorrecting) => (isCorrecting ? readDishes(lines) : misreadDishes(lines));
      expect(await research()).toMatchObject(found(620));
      expect(countReadings(ai)).toBe(2);
    });

    test("書き直しても合わない行は捨て、合った行だけを使うこと", async () => {
      ai.read = (lines) =>
        readDishes(lines).map((dish) => (dish.name === "見本丼" ? { ...dish, kcal: "999" } : dish));
      expect(await research()).not.toMatchObject({ answer: "found" });
      expect(await search("見本うどん")).toMatchObject(found(500));
      expect(countReadings(ai)).toBe(2);
    });

    test("画像は2度読み、同じに読めた値だけを使うこと", async () => {
      pages[`${origin}/item/1`] = { image: "見本丼 620kcal" };
      pages[`${origin}/item/2`] = { image: "見本うどん 500kcal" };
      const readUdon = vi.fn<typeof readDishes>(readDishes).mockImplementationOnce(misreadDishes);
      ai.read = (lines) => (lines.includes("うどん") ? readUdon(lines) : readDishes(lines));
      expect(await research()).toMatchObject(found(620));
      expect(await search("見本うどん")).not.toMatchObject({ answer: "found" });
      expect(countReadings(ai)).toBe(4);
    });

    test("ページが10を超えたら段を分け、開けないページがあっても、ほかの品を使うこと", async () => {
      const paths = Array.from({ length: 12 }, (_, index) => `/item/${index + 1}`);
      pages[`${origin}/list`] = listPage(paths);
      for (const [index, path] of paths.entries()) {
        pages[`${origin}${path}`] = itemPage(`見本${index + 1}番`, 500 + index);
      }
      pages[`${origin}/item/5`] = { failure: statusFailure(503) };
      await research();
      expect(await search("見本12番")).toMatchObject(found(511));
      expect(await countRows()).toMatchObject({ menu_items: 11, menu_pages: 13 });
      expect(countReadings(ai)).toBe(2);
    });

    test("1つの束で AI の口が断られたら、まだ始めていない束を読まないこと", async () => {
      const paths = Array.from({ length: 120 }, (_, index) => `/item/${index + 1}`);
      pages[`${origin}/list`] = listPage(paths);
      for (const [index, path] of paths.entries()) {
        pages[`${origin}${path}`] = itemPage(`見本${index + 1}番`, 500 + index);
      }
      const held = [1, 11, 21, 31, 41].map((number) =>
        holdOpening(pages, `${origin}/item/${number}`),
      );
      const finish = await watchBackgroundWork();
      await search();
      for (const { waitForOpening } of held) await waitForOpening();
      serveSites({ "https://api.anthropic.com/v1/messages": status(401) });
      for (const { release } of held) release();
      await finish();
      expect(await search()).toEqual(failed("source_error", day / 1000));
      expect((await listPurposes()).filter(isReading).length).toBeLessThanOrEqual(5);
    });

    test("まとめて返せない大きさのページは、1つずつ開き直すこと", async () => {
      const open = openSpy.getMockImplementation();
      openSpy.mockImplementation(async (request) => {
        const opened = (await open?.(request)) ?? [];
        return request.urls.length === 1 ? opened : opened.map(toTooLarge);
      });
      expect(await research()).toMatchObject(found(620));
    });
  });

  describe("始めないとき", () => {
    test("公式のドメインを知らない店は、AI を呼ばずに unverified_site を返すこと", async () => {
      await seedShop({ name: "見本食堂" });
      expect(await search()).toEqual(missed("unverified_site", 30));
      expect(await countRows()).toMatchObject({ searches: 0 });
    });

    test("止めた店は、AI を呼ばないこと", async () => {
      await seedShop({ name: "見本食堂", domains: ["sample.example"] });
      await stop();
      expect(await search()).toMatchObject({ reason: "stopped" });
      expect(await countRows()).toMatchObject({ searches: 0 });
    });

    test("始めて終わっていない調べものは6店までで、7店めは空くまで始めないこと", async () => {
      const names = ["一", "二", "三", "四", "五", "六", "七"].map((number) => `見本${number}号店`);
      for (const name of names) await seedShop({ name, domains: ["sample.example"] });
      const held = holdOpening(pages, "https://sample.example/");
      const finish = await watchBackgroundWork();
      for (const name of names) expect(await search("見本丼", name)).toEqual(pending);
      expect(await countRows()).toMatchObject({ searches: 6 });
      held.release();
      await finish();
      expect(await search("見本丼", "見本六号店")).toMatchObject(found(620));
      expect(await search("見本丼", "見本七号店")).toEqual(pending);
      expect(await countRows()).toMatchObject({ searches: 7 });
    });

    test("1日に10店を始めたら、次の日まで daily_limit を返すこと", async () => {
      await seedShop({
        name: "見本亭",
        misses: Array.from({ length: 10 }, () => ({
          reason: "not_published" as const,
          missedAt: new Date(noonInJapan).toISOString(),
        })),
      });
      await seedShop({ name: "見本食堂", domains: ["sample.example"] });
      expect(await search()).toEqual(failed("daily_limit", 12 * 3600));
      vi.advanceTimersByTime(12 * hour);
      expect(await search()).toEqual(pending);
    });

    test("1人が1日に3店を始めたら、その人にだけ、次の日まで daily_limit を返すこと", async () => {
      const names = ["一", "二", "三", "四"].map((number) => `見本${number}号店`);
      for (const name of names) await seedShop({ name, domains: ["sample.example"] });
      const [first = "", second = "", third = "", fourth = ""] = names;
      const finish = await watchBackgroundWork();
      for (const name of [first, first, second, third]) await search("見本丼", name, "見本さん");
      expect(await search("見本丼", fourth, "見本さん")).toEqual(failed("daily_limit", 12 * 3600));
      expect(await search("見本丼", fourth, "別の人")).toEqual(pending);
      await finish();
      expect(await search("見本丼", first, "見本さん")).toMatchObject(found(620));
      vi.advanceTimersByTime(12 * hour);
      await seedShop({ name: "見本五号店", domains: ["sample.example"] });
      expect(await search("見本丼", "見本五号店", "見本さん")).toEqual(pending);
    });

    test("新しい店の費用が月の上限に届いたら、次の月まで monthly_limit を返すこと", async () => {
      await seedShop({ name: "見本食堂", domains: ["sample.example"] });
      await spend("read_first_menu", 3.1);
      expect(await search()).toEqual(failed("monthly_limit", 30.5 * 86_400));
      vi.advanceTimersByTime(30.5 * day);
      expect(await search()).toEqual(pending);
    });

    test("使った量の返らなかった呼び出しも、見積もりで月の上限に数えること", async () => {
      await seedShop({ name: "見本食堂", domains: ["sample.example"] });
      await beginCall("read_first_menu", 3.1);
      expect(await search()).toMatchObject({ reason: "monthly_limit" });
    });

    test("調べ直しの費用は、新しい店の上限に数えないこと", async () => {
      await seedShop({ name: "見本食堂", domains: ["sample.example"] });
      await spend("read_menu_again", 100);
      expect(await search()).toEqual(pending);
    });
  });

  describe("費用の上限に、調べている途中で届いたとき", () => {
    beforeEach(() => seedShop({ name: "見本食堂", domains: ["sample.example"] }));

    test("1店の上限なら、次の AI を呼ばずに打ち切り、source_error と記録すること", async () => {
      ai.usage = { inputTokens: 100_000, outputTokens: 140_000 };
      expect(await research()).toEqual(failed("source_error", day / 1000));
      expect(ai.requests).toHaveLength(2);
      expect(await countRows()).toMatchObject({ search_pages: 0, menus: 0 });
    });

    test("月の上限なら、次の AI を呼ばずに打ち切り、店の失敗とは記録しないこと", async () => {
      await spend("find_first_menu", 3.0999);
      expect(await research()).toMatchObject({ reason: "monthly_limit" });
      expect(ai.requests).toHaveLength(1);
      expect(await countRows()).toMatchObject({ searches: 0, search_misses: 0 });
    });
  });

  describe("調べているあいだに、書いてはいけなくなったとき", () => {
    let held: ReturnType<typeof holdOpening>;
    let finishResearch: () => Promise<void>;
    beforeEach(async () => {
      await seedShop({ name: "見本食堂", domains: ["sample.example"] });
      finishResearch = await watchBackgroundWork();
      held = holdOpening(pages, `${origin}/item/1`);
      await search();
      await held.waitForOpening();
    });

    test("店を止めたら、値も途中の結果も残さず、AI を続けて呼ばないこと", async () => {
      const callCount = ai.requests.length;
      await stop();
      held.release();
      await finishResearch();
      expect(await countRows()).toMatchObject({ searches: 0, search_pages: 0, menus: 0 });
      expect(ai.requests).toHaveLength(callCount);
      expect(await search()).toMatchObject({ reason: "stopped" });
    });

    test("スイッチを切ったら、次の AI を呼ばずに終わり、店の失敗とは記録しないこと", async () => {
      const callCount = ai.requests.length;
      enableMenuResearch({ MENU_RESEARCH: "false" });
      await abortCatalogDurableObject();
      held.release();
      await finishResearch();
      expect(ai.requests).toHaveLength(callCount);
      expect(await countRows()).toMatchObject({ searches: 0, search_misses: 0, menus: 0 });
    });

    test("値を消したら途中の結果も消え、使った量の記録は残ること", async () => {
      await exports.DeveloperOperations.erase("見本食堂");
      await exports.DeveloperOperations.resume({ scope: "shop", shop: "見本食堂" });
      const erased = await countRows();
      expect(erased).toMatchObject({ searches: 0, search_pages: 0, search_ai_calls: 0 });
      expect(erased["ai_call_usages"]).toBe(4);
      held.release();
      await finishResearch();
      expect(await countRows()).toEqual(erased);
    });

    test("開発者が表を登録したら、その値に重ねて書かないこと", async () => {
      await registerMenu({ shop: "見本食堂", url: `${origin}/menu`, kcal: 700 });
      held.release();
      await finishResearch();
      expect(await search()).toMatchObject(found(700));
      expect(await countRows()).toMatchObject({ menus: 1, menu_pages: 0, searches: 0 });
    });

    test("30分を過ぎたら切れたとみて始め直し、遅れて来た結果は書かないこと", async () => {
      const pickedUpAt = await readPickedUpAt();
      vi.setSystemTime(pickedUpAt + 30 * minute - 1);
      expect(await search()).toEqual(pending);
      expect(await countRows()).toMatchObject({ searches: 1 });
      vi.setSystemTime(pickedUpAt + 30 * minute);
      expect(await search()).toEqual(pending);
      expect(await countRows()).toMatchObject({ searches: 2 });
      held.release();
      await finishResearch();
      expect(await search()).toMatchObject(found(620));
      expect(await countRows()).toMatchObject({ menus: 1, search_findings: 1, search_pages: 0 });
    });

    test("2度続けて切れたら、1日待ってから始め直すこと", async () => {
      vi.advanceTimersByTime(30 * minute);
      await search();
      await vi.waitFor(async () => expect(await countRows()).toMatchObject({ search_pickups: 2 }));
      vi.advanceTimersByTime(30 * minute);
      expect(await search()).toMatchObject({ reason: "source_error" });
      expect(await countRows()).toMatchObject({ searches: 2 });
      held.release();
      await finishResearch();
    });
  });

  describe("始めた調べものが、動き出さずに待っているとき", () => {
    let startSpy: MockInstance<typeof env.RESEARCH_MENU.create>;
    beforeEach(async () => {
      await seedShop({ name: "見本食堂", domains: ["sample.example"] });
      startSpy = vi.spyOn(env.RESEARCH_MENU, "create").mockReturnValue(new Promise(() => {}));
      await search();
    });

    test("30分を過ぎてから動き出しても、最後まで調べること", async () => {
      vi.advanceTimersByTime(2 * hour);
      expect(await search()).toEqual(pending);
      await runWaitingResearch(startSpy);
      expect(await search()).toMatchObject(found(620));
      expect(await countRows()).toMatchObject({ searches: 1, search_misses: 0 });
    });

    test("切れたとみる30分を、動き出した時から数えること", async () => {
      const catalog = getCatalogDurableObject(env);
      const started = readStartedSearch(startSpy);
      vi.advanceTimersByTime(hour);
      await catalog.beginSearch(started);
      vi.advanceTimersByTime(20 * minute);
      await catalog.beginSearch(started);
      vi.advanceTimersByTime(10 * minute - 1);
      expect(await search()).toEqual(pending);
      expect(await countRows()).toMatchObject({ searches: 1 });
      vi.advanceTimersByTime(1);
      expect(await catalog.beginSearch(started)).toBeUndefined();
      expect(await search()).toEqual(pending);
      expect(await countRows()).toMatchObject({ searches: 2 });
    });

    test("動き出さないまま3時間を過ぎたら、失敗にも1日の数にも入れずに始め直すこと", async () => {
      vi.advanceTimersByTime(3 * hour - 1);
      expect(await search()).toEqual(pending);
      expect(await countRows()).toMatchObject({ searches: 1 });
      vi.advanceTimersByTime(1);
      expect(await countSearchesToday()).toBe(0);
      await search();
      vi.advanceTimersByTime(3 * hour);
      expect(await search()).toEqual(pending);
      expect(await countRows()).toMatchObject({ searches: 3 });
      expect(await countSearchesToday()).toBe(1);
    });

    test("3時間を過ぎてから動き出したら、ページも AI も使わず、何も書かずに終わること", async () => {
      vi.advanceTimersByTime(3 * hour);
      const before = await countRows();
      await runWaitingResearch(startSpy);
      expect(ai.requests).toEqual([]);
      expect(openSpy).not.toHaveBeenCalled();
      expect(await countRows()).toEqual(before);
    });
  });

  describe("Cloudflare Workflows が、調べものを受け付けなかったとき", () => {
    beforeEach(async () => {
      await seedShop({ name: "見本食堂", domains: ["sample.example"] });
      vi.spyOn(env.RESEARCH_MENU, "create").mockRejectedValueOnce(new Error("作れない"));
    });

    test("待っているものに数えず、次に聞かれたら始めること", async () => {
      expect(await search()).toEqual(pending);
      await vi.waitFor(async () => expect(await countRows()).toMatchObject({ searches: 0 }));
      expect(await research()).toMatchObject(found(620));
    });
  });

  describe("調べている途中で Durable Object が落ちたとき", () => {
    test("聞き直されなくても、同じ調べものが終わること", async () => {
      await seedShop({ name: "見本食堂", domains: ["sample.example"] });
      const held = holdOpening(pages, `${origin}/item/1`);
      await search();
      await held.waitForOpening();
      await abortCatalogDurableObject();
      held.release();
      await vi.waitFor(async () => expect(await search()).toMatchObject(found(620)));
      expect(await countRows()).toMatchObject({ searches: 1, menus: 1 });
    });
  });

  describe("同じ段が、もう1度動いたとき", () => {
    let started: StartedSearch;
    beforeEach(async () => {
      await seedShop({ name: "見本食堂", domains: ["sample.example"] });
      started = { searchId: 1, menuId: null, startedAt: Date.now() };
      await runInDurableObject(getCatalogDurableObject(env), (_, { storage }) => {
        drizzle(storage)
          .insert(catalogTables.searches)
          .values({ shopId: 1, startedAt: new Date(started.startedAt) })
          .run();
      });
      await getCatalogDurableObject(env).beginSearch(started);
      await getCatalogDurableObject(env).saveSearchFinding(started, chosenItems, []);
    });

    test("探し終えていれば、探し直さずに、読む束の数を返すこと", async () => {
      expect(await getCatalogDurableObject(env).beginSearch(started)).toMatchObject({
        batchCount: 1,
      });
    });

    test("探し終えていれば、段をやり直しても、探す AI を呼ばずに読むこと", async () => {
      const introspector = await introspectWorkflow(env.RESEARCH_MENU);
      await env.RESEARCH_MENU.create({ params: started });
      const [instance] = await introspector.get();
      await instance?.waitForStatus("complete");
      await introspector.dispose();
      expect(await listPurposes()).toEqual(["read_first_menu"]);
      expect(await search()).toMatchObject(found(620));
    });

    test("始めた時刻の違う調べものは、番号が同じでも書かないこと", async () => {
      await getCatalogDurableObject(env).recordSearchFailure(startMinuteEarlier(started));
      expect(await countRows()).toMatchObject({ search_misses: 0 });
    });

    test("30分を過ぎたら、続きを始めず、次の AI も呼ばせないこと", async () => {
      vi.advanceTimersByTime(30 * minute);
      const catalog = getCatalogDurableObject(env);
      expect(await catalog.beginReading(started, 0)).toBeUndefined();
      expect(await catalog.beginResearchCall(started, halfLimitCall)).toBeUndefined();
    });

    test("動いている呼び出しと合わせて1店の上限を超えるあいだは待たせ、使った量が返ったら始めること", async () => {
      const catalog = getCatalogDurableObject(env);
      const first = await catalog.beginResearchCall(started, halfLimitCall);
      expect(first).toMatchObject({ state: "begun" });
      expect(await catalog.beginResearchCall(started, halfLimitCall)).toEqual({ state: "waiting" });
      if (first?.state === "begun") {
        await catalog.recordResearchUsage(first.aiCallId, {
          inputTokens: 1,
          outputTokens: 1,
          cacheReadInputTokens: 0,
          cacheCreationInputTokens: 0,
          webSearchCount: 0,
        });
      }
      expect(await catalog.beginResearchCall(started, halfLimitCall)).toMatchObject({
        state: "begun",
      });
      vi.advanceTimersByTime(10 * minute);
      expect(await catalog.beginResearchCall(started, halfLimitCall)).toMatchObject({
        state: "begun",
      });
      vi.advanceTimersByTime(10 * minute);
      expect(await catalog.beginResearchCall(started, halfLimitCall)).toBeUndefined();
    });

    test("読んだページを2度書いても、行を重ねず、読むページから外すこと", async () => {
      const catalog = getCatalogDurableObject(env);
      await catalog.savePageReadings(started, [readingOfItem], []);
      await catalog.savePageReadings(started, [readingOfItem], []);
      expect(await countRows()).toMatchObject({ search_rows: 1, search_page_readings: 2 });
      expect(await catalog.beginReading(started, 0)).toMatchObject({ pages: [] });
    });

    test("まとめを2度書いても、失敗があとから届いても、先に書いた表を変えないこと", async () => {
      const catalog = getCatalogDurableObject(env);
      await catalog.savePageReadings(started, [readingOfItem], []);
      await catalog.finishSearch(started);
      const before = await countRows();
      expect(before).toMatchObject({ menus: 1, search_findings: 1 });
      await catalog.finishSearch(started);
      await catalog.recordSearchFailure(started);
      expect(await countRows()).toEqual(before);
    });

    test("転送の途中で通ったホストが止まっていたら、書かないこと", async () => {
      await stop({ scope: "domain", domain: "hop.example" });
      await getCatalogDurableObject(env).savePageReadings(
        started,
        [readingOfItem],
        ["hop.example"],
      );
      expect(await countRows()).toMatchObject({ searches: 0, search_rows: 0 });
    });
  });

  describe("登録した表が変わったとき", () => {
    beforeEach(async () => {
      await seedShop({ name: "見本食堂", domains: ["sample.example"] });
      site[`${origin}/menu`] = html(menuHtml(700));
      await registerServedMenu();
      vi.advanceTimersByTime(7 * day + 1);
    });

    test("古い値を stale と working で返し続け、調べ終わったら新しい値を返すこと", async () => {
      site[`${origin}/menu`] = html(menuHtml(710));
      const held = holdOpening(pages, `${origin}/item/1`);
      const finish = await watchBackgroundWork();
      expect(await search()).toMatchObject({ ...found(700), stale: true, working: true });
      await held.waitForOpening();
      expect(await search()).toMatchObject({ ...found(700), stale: true, working: true });
      held.release();
      await finish();
      expect(await search()).toMatchObject({ ...found(620), stale: false, working: false });
      expect(new Set(await listPurposes())).toEqual(
        new Set(["find_menu_again", "read_menu_again"]),
      );
    });

    test("表が 404 と 410 になったときと、読めなくなったときも、調べ直すこと", async () => {
      for (const respond of [status(404), status(410), html("短い")]) {
        site[`${origin}/menu`] = respond;
        expect(await research()).toMatchObject({ ...found(620), stale: false });
        await exports.DeveloperOperations.erase("見本食堂");
        await exports.DeveloperOperations.resume({ scope: "shop", shop: "見本食堂" });
        site[`${origin}/menu`] = html(menuHtml(700));
        await registerServedMenu();
        vi.advanceTimersByTime(7 * day + 1);
      }
      expect(await countRows()).toMatchObject({ searches: 0 });
    });

    test("一時の失敗では、調べ直さないこと", async () => {
      site[`${origin}/menu`] = status(503);
      expect(await research()).toMatchObject({ ...found(700), stale: true, working: false });
      expect(await countRows()).toMatchObject({ searches: 0 });
    });

    test("変わっていなければ、調べ直さないこと", async () => {
      expect(await research()).toMatchObject({ ...found(700), stale: false });
      expect(await countRows()).toMatchObject({ searches: 0 });
    });

    test("調べ直しの費用が月の上限に届いていたら、古い値を返し続けること", async () => {
      await spend("read_menu_again", 6.2);
      site[`${origin}/menu`] = html(menuHtml(710));
      expect(await research()).toMatchObject({ ...found(700), stale: true, working: false });
      expect(ai.requests).toEqual([]);
    });
  });

  describe("調べ直した表の品が、8割より減っていたとき", () => {
    beforeEach(async () => {
      await seedShop({
        name: "見本食堂",
        domains: ["sample.example"],
        menus: [
          {
            readAt: "2040-09-01T00:00:00Z",
            url: `${origin}/menu`,
            items: ["見本丼", "見本うどん", "見本そば"].map((name) => ({
              name,
              sizes: [{ size: null, kcal: 700 }],
            })),
          },
        ],
      });
      site[`${origin}/menu`] = html(menuHtml(710));
    });

    test("置き換えずに古い値を返し続け、次は30日待ってから調べ直すこと", async () => {
      expect(await research()).toMatchObject({ ...found(700), stale: true, working: false });
      expect(await countRows()).toMatchObject({ search_misses: 1, menus: 1 });
      vi.advanceTimersByTime(7 * day);
      await research();
      expect(await countRows()).toMatchObject({ searches: 2, menus: 1 });
      vi.advanceTimersByTime(7 * day);
      await research();
      expect(await countRows()).toMatchObject({ searches: 2, menus: 1 });
    });
  });

  describe("調べて入れた表を確かめ直すとき", () => {
    beforeEach(async () => {
      pages[`${origin}/item/3`] = { failure: statusFailure(404) };
      pages[`${origin}/list`] = listPage(["/item/1", "/item/2", "/item/3"]);
      await seedShop({ name: "見本食堂", domains: ["sample.example"] });
      await research();
      ai.requests.length = 0;
      vi.advanceTimersByTime(7 * day + 1);
    });

    test("どのページも変わっていなければ、AI を呼ばずに期限を延ばすこと", async () => {
      expect(await research()).toMatchObject({ ...found(620), stale: false });
      expect(ai.requests).toEqual([]);
      expect(await countRows()).toMatchObject({ checks: 2, check_confirmations: 2, menus: 1 });
    });

    test("1つのページが変わっていれば、調べ直すこと", async () => {
      pages[`${origin}/item/2`] = itemPage("見本うどん", 510);
      await research();
      expect(await search("見本うどん")).toMatchObject({ ...found(510), stale: false });
    });

    test("選ぶのに使った一覧が変わっていれば、調べ直すこと", async () => {
      pages[`${origin}/item/4`] = itemPage("見本カレー", 800);
      pages[`${origin}/list`] = listPage(["/item/1", "/item/2", "/item/4"]);
      await research();
      expect(await search("見本カレー")).toMatchObject({ ...found(800), stale: false });
    });

    test("前は開けなかったページが開けたら、調べ直すこと", async () => {
      pages[`${origin}/item/3`] = itemPage("見本そば", 450);
      await research();
      expect(await search("見本そば")).toMatchObject({ ...found(450), stale: false });
    });

    test("ページを一時だけ開けなければ、調べ直さずに、1日待って確かめ直すこと", async () => {
      pages[`${origin}/item/1`] = { failure: statusFailure(503) };
      expect(await research()).toMatchObject({ ...found(620), stale: true, working: false });
      expect(ai.requests).toEqual([]);
      pages[`${origin}/item/1`] = itemPage("見本丼", 620);
      vi.advanceTimersByTime(day);
      expect(await research()).toMatchObject({ stale: false });
    });
  });

  describe("調べて入れた表を、開発者が取り消したとき", () => {
    beforeEach(async () => {
      await seedShop({ name: "見本食堂", domains: ["sample.example"] });
      await research();
      await exports.DeveloperOperations.retract("見本食堂");
      vi.advanceTimersByTime(day);
    });

    test("調べ直して同じ中身を同じ値で読んだら、入れずに value_rejected と記録すること", async () => {
      expect(await research()).toMatchObject({ answer: "not_found", reason: "value_rejected" });
      expect(await countRows()).toMatchObject({ searches: 2, search_misses: 1, menus: 1 });
    });

    test("調べ直して、前に使ったページの一部だけを読んだら、入れないこと", async () => {
      pages[`${origin}/item/2`] = { failure: statusFailure(404) };
      expect(await research()).toMatchObject({ answer: "not_found", reason: "value_rejected" });
      expect(await countRows()).toMatchObject({ menus: 1 });
    });

    test("ページが変わり、違う値を読んだら、入れること", async () => {
      pages[`${origin}/item/1`] = itemPage("見本丼", 630);
      expect(await research()).toMatchObject({ ...found(630), stale: false });
    });
  });

  describe("知らない呼び名が、値の無い1つの店に決まったとき", () => {
    beforeEach(() => {
      mockCreateShopIdentifierOk({
        identify: async () => ({
          result: "answered",
          shops: [{ name: "見本食堂", domains: ["sample.example"] }],
          usage: { inputTokens: 1, outputTokens: 1 },
        }),
      });
    });

    test("聞き直されなくても、その店を調べること", async () => {
      expect(await search("見本丼", "みほん")).toEqual(pending);
      await vi.waitFor(async () => expect(await countRows()).toMatchObject({ menus: 1 }));
      expect(await search("見本丼", "みほん")).toMatchObject(found(620));
    });

    test("調べている途中で呼び名を忘れさせたら、店ごと消え、結果も書かないこと", async () => {
      const finish = await watchBackgroundWork();
      const held = holdOpening(pages, `${origin}/item/1`);
      await search("見本丼", "みほん");
      await held.waitForOpening();
      expect(await exports.DeveloperOperations.forgetName("みほん")).toEqual({
        result: "forgotten",
      });
      expect(await exports.DeveloperOperations.forgetName("見本食堂")).toEqual({
        result: "forgotten",
      });
      held.release();
      await finish();
      expect(await countRows()).toMatchObject({ shops: 0, searches: 0, search_pages: 0, menus: 0 });
    });
  });

  describe("呼び名を見分けているあいだに、その店が止まったとき", () => {
    let startSpy: MockInstance<typeof env.RESEARCH_MENU.create>;
    beforeEach(() => {
      startSpy = vi.spyOn(env.RESEARCH_MENU, "create");
      mockCreateShopIdentifierOk({
        identify: async () => {
          await stop();
          return {
            result: "answered",
            shops: [{ name: "見本食堂", domains: ["sample.example"] }],
            usage: { inputTokens: 1, outputTokens: 1 },
          };
        },
      });
    });

    test("調べ始めないこと", async () => {
      const finish = await watchBackgroundWork();
      await search("見本丼", "みほん");
      await finish();
      expect(startSpy).not.toHaveBeenCalled();
      expect(await countRows()).toMatchObject({ shops: 1, searches: 0 });
    });
  });

  describe("スイッチが切ってあるか、鍵が無いとき", () => {
    test("鍵があってもスイッチが切ってあれば、AI を呼ばず、今と同じ返事を返すこと", async () => {
      enableMenuResearch({ MENU_RESEARCH: "false" });
      await seedShop({ name: "見本食堂", domains: ["sample.example"] });
      await seedShop({ name: "見本亭" });
      expect([await search(), await search("見本丼", "見本亭")]).toEqual([
        missed("not_published", 1),
        missed("not_published", 1, "見本亭"),
      ]);
      expect(await countRows()).toMatchObject({ searches: 0, ai_calls: 0 });
    });

    test("スイッチが切ってあれば、表が変わっていても、調べ直さないこと", async () => {
      enableMenuResearch({ MENU_RESEARCH: "false" });
      await seedShop({ name: "見本食堂", domains: ["sample.example"] });
      site[`${origin}/menu`] = html(menuHtml(700));
      await registerServedMenu();
      vi.advanceTimersByTime(7 * day + 1);
      site[`${origin}/menu`] = html(menuHtml(710));
      expect(await research()).toMatchObject({ ...found(700), stale: true, working: false });
      expect(await countRows()).toMatchObject({ searches: 0, ai_calls: 0, check_failures: 1 });
    });

    test("スイッチが入っていても鍵が無ければ、今と同じ返事を返すこと", async () => {
      enableMenuResearch({ ANTHROPIC_API_KEY: "" });
      await seedShop({ name: "見本食堂", domains: ["sample.example"] });
      expect(await search()).toEqual(missed("not_published", 1));
      expect(await countRows()).toMatchObject({ searches: 0 });
    });
  });

  describe("Workflow に残るもの", () => {
    let introspector: Awaited<ReturnType<typeof introspectWorkflow>>;
    beforeEach(async () => {
      await seedShop({ name: "見本食堂", domains: ["sample.example"] });
      introspector = await introspectWorkflow(env.RESEARCH_MENU);
      return () => introspector.dispose();
    });

    test("段の返り値が、束の数と結果の種類だけであること", async () => {
      await search();
      await vi.waitFor(async () => expect(await introspector.get()).toHaveLength(1));
      const [instance] = await introspector.get();
      await instance?.waitForStatus("complete");
      expect([
        await instance?.waitForStepResult({ name: "読むページを探す" }),
        await instance?.waitForStepResult({ name: "1束目のページを読む" }),
        await instance?.waitForStepResult({ name: "まとめて書く" }),
      ]).toEqual([1, "settled", "settled"]);
    });
  });
});

const minute = 60_000;
const hour = 60 * minute;
const day = 24 * hour;
const noonInJapan = new Date("2040-10-01T12:00:00+09:00").getTime();
const origin = "https://www.sample.example";

const pending = { answer: "pending", retryAfterSeconds: 60 };

const found = (kcal: number) => ({ answer: "found", items: [{ sizes: [{ kcal }] }] });

const missed = (reason: string, days: number, shop = "見本食堂") => ({
  answer: "not_found",
  reason,
  shop,
  retryAfterSeconds: days * 86_400,
});

const failed = (reason: string, retryAfterSeconds: number) => ({
  answer: "failed",
  reason,
  retryAfterSeconds,
});

const search = (item = "見本丼", shop = "見本食堂", requester?: string): Promise<SearchAnswer> =>
  exports.default.search({ shop, item, ...(requester === undefined ? {} : { requester }) });

const research = async (item?: string): Promise<SearchAnswer> => {
  const finish = await watchBackgroundWork();
  await search(item);
  await finish();
  return search();
};

const readPickedUpAt = (): Promise<number> =>
  runInDurableObject(getCatalogDurableObject(env), (_, { storage }) => {
    const pickup = drizzle(storage).select().from(catalogTables.searchPickups).get();
    if (pickup === undefined) throw new Error("調べものが動き出していない");
    return pickup.pickedUpAt.getTime();
  });

const readStartedSearch = ({
  mock,
}: MockInstance<typeof env.RESEARCH_MENU.create>): StartedSearch => {
  const started = mock.calls[0]?.[0]?.params;
  if (started === undefined) throw new Error("調べものが始まっていない");
  return started;
};

const runWaitingResearch = async (
  startSpy: MockInstance<typeof env.RESEARCH_MENU.create>,
): Promise<void> => {
  const params = readStartedSearch(startSpy);
  startSpy.mockRestore();
  const introspector = await introspectWorkflow(env.RESEARCH_MENU);
  await env.RESEARCH_MENU.create({ params });
  const [instance] = await introspector.get();
  await instance?.waitForStatus("complete");
  await introspector.dispose();
};

const countSearchesToday = async (): Promise<number> =>
  (await exports.DeveloperOperations.status()).aiSpending.searches.today;

const stop = (target: Parameters<typeof exports.DeveloperOperations.stop>[0] = stopTarget) =>
  exports.DeveloperOperations.stop(target, "requested");
const stopTarget = { scope: "shop", shop: "見本食堂" } as const;

const itemPage = (name: string, kcal: number): ServedPage => ({
  html: `<p>${name}</p><p>エネルギー ${kcal}kcal</p>`,
});

const listPage = (paths: string[]): ServedPage => ({
  html: `<p>品の一覧</p>${paths.map((path) => `<p>${path}</p>`).join("")}`,
  links: paths.map((path) => `${origin}${path}`),
});

const createPages = (): ServedPages => ({
  "https://sample.example/": { html: "<p>見本食堂</p>", links: [`${origin}/list`] },
  [`${origin}/list`]: listPage(["/item/1", "/item/2"]),
  [`${origin}/item/1`]: itemPage("見本丼", 620),
  [`${origin}/item/2`]: itemPage("見本うどん", 500),
});

const choosingItems = () => [
  [callTool("open_page", { url: "https://sample.example/" })],
  [callTool("open_page", { url: `${origin}/list` })],
  [callTool("choose_links", { pages: [2], url_words: "/item/" })],
  [callTool("finish", { result: "chosen" })],
];

const misreadDishes = (lines: string): WrittenDish[] =>
  readDishes(lines).map((dish) => ({ ...dish, kcal: "999" }));

const countReadings = ({ requests }: ResearchAi): number =>
  requests.filter(({ tools }) => tools === undefined).length;

const toTooLarge = ({ url }: OpenedPage): OpenedPage => ({
  url,
  result: "failed",
  failure: { reason: "source_error", cause: { type: "too_large" } },
});

const chosenItems = {
  result: "chosen" as const,
  pageUrls: [`${origin}/item/1`],
  listPages: [{ url: `${origin}/list`, contentHash: "一覧の指紋" }],
};

const readingOfItem = {
  position: 0,
  contentHash: "品の指紋",
  failureReason: null,
  rejectedRows: [],
  rows: [
    {
      section: null,
      name: "見本丼",
      size: null,
      kcal: 620,
      protein: null,
      fat: null,
      carbohydrate: null,
      salt: null,
      others: [],
    },
  ],
};

const menuHtml = (kcal: number): string =>
  `<p>見本食堂の栄養成分表です。表示の値は、標準のレシピから計算した1食あたりの目安で、盛り付けによって変わります。</p><table><tr><td>見本丼</td><td>${kcal}kcal</td></tr></table>`;

const registerServedMenu = async (): Promise<void> => {
  const url = `${origin}/menu`;
  const contentHash = await readContentHash("見本食堂", url);
  await registerMenu({ shop: "見本食堂", url, kcal: 700, contentHash });
};

const listPurposes = (): Promise<string[]> =>
  runInDurableObject(getCatalogDurableObject(env), (_, { storage }) =>
    drizzle(storage)
      .select()
      .from(catalogTables.aiCalls)
      .all()
      .map(({ purpose }) => purpose),
  );

const startMinuteEarlier = (started: StartedSearch): StartedSearch => ({
  ...started,
  startedAt: started.startedAt - minute,
});

const isReading = (purpose: string): boolean => purpose === "read_first_menu";

const spend = (
  purpose: (typeof catalogTables.aiCalls.$inferInsert)["purpose"],
  dollars: number,
): Promise<void> =>
  runInDurableObject(getCatalogDurableObject(env), (_, { storage }) => {
    const db = drizzle(storage);
    const { id: aiCallId } = db
      .insert(catalogTables.aiCalls)
      .values({ purpose, model: "claude-haiku-5-5", calledAt: new Date() })
      .returning()
      .get();
    db.insert(catalogTables.aiCallUsages)
      .values({ aiCallId, inputTokens: 0, outputTokens: Math.ceil((dollars / 0.5) * 1_000_000) })
      .run();
  });

const halfLimitCall = {
  activity: "read",
  model: "claude-haiku-5-5",
  estimate: { inputTokens: 0, outputTokens: 160_000, webSearchCount: 0 },
} as const;

const beginCall = (
  purpose: (typeof catalogTables.aiCalls.$inferInsert)["purpose"],
  dollars: number,
): Promise<void> =>
  runInDurableObject(getCatalogDurableObject(env), (_, { storage }) => {
    const db = drizzle(storage);
    const { id: aiCallId } = db
      .insert(catalogTables.aiCalls)
      .values({ purpose, model: "claude-haiku-5-5", calledAt: new Date() })
      .returning()
      .get();
    db.insert(catalogTables.aiCallEstimates)
      .values({
        aiCallId,
        inputTokens: 0,
        outputTokens: Math.ceil((dollars / 0.5) * 1_000_000),
        webSearchCount: 0,
      })
      .run();
  });

const holdOpening = (pages: ServedPages, url: string) => {
  const page = pages[url];
  if (page === undefined || typeof page === "function")
    throw new Error(`開けるページが無い: ${url}`);
  const held = Promise.withResolvers<ServedPage>();
  const openHeld = vi.fn<() => Promise<ServedPage>>(() => held.promise);
  pages[url] = openHeld;
  return {
    waitForOpening: () => vi.waitFor(() => expect(openHeld).toHaveBeenCalled()),
    release: () => held.resolve(page),
  };
};
