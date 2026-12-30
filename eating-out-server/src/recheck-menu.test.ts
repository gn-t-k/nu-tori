import { env, introspectWorkflow, reset, runInDurableObject } from "cloudflare:test";
import { exports } from "cloudflare:workers";
import { beforeEach, describe, expect, type MockInstance, test, vi } from "vitest";
import type { SearchAnswer } from "./domain/search-answer";
import type { StopTarget } from "./domain/stop-target";
import type { StartedRecheck } from "./durable-object/find-unfinished-recheck";
import { getCatalogDurableObject } from "./durable-object/get-catalog-durable-object";
import type { RecheckReading } from "./durable-object/record-recheck";
import { abortCatalogDurableObject } from "./testing/abort-catalog-durable-object";
import { countRows } from "./testing/count-rows";
import { interruptBackgroundWork } from "./testing/interrupt-background-work";
import { readContentHash, registerMenu } from "./testing/register-menu";
import { seedShop } from "./testing/seed-shop";
import {
  html,
  listRequestedUrls,
  nestedTooDeep,
  redirect,
  serveSites,
  type Site,
  status,
} from "./testing/serve-sites";
import { watchBackgroundWork } from "./testing/watch-background-work";

describe("登録した店の表の確かめ直し", () => {
  let site: Site;
  let fetchSpy: MockInstance<typeof fetch>;
  beforeEach(async () => {
    await reset();
    vi.useFakeTimers({ toFake: ["Date"], now: new Date("2040-10-01T00:00:00Z") });
    site = { [menuUrl]: page(700) };
    fetchSpy = serveSites(site);
    await registerServedMenu(700);
    return () => vi.useRealTimers();
  });

  describe("最後に確かめてから7日ちょうどのとき", () => {
    test("取りに行かず、期限内の値を返すこと", async () => {
      vi.advanceTimersByTime(7 * day);
      expect(await search()).toMatchObject({ ...found(700), stale: false, working: false });
      expect(countMenuRequests(fetchSpy)).toBe(0);
    });
  });

  describe("期限内に、登録し直そうとした表が検査に落ちたとき", () => {
    test("取りに行かず、前の値を期限内として返すこと", async () => {
      await registerMenu({
        shop: "見本食堂",
        url: menuUrl,
        kcal: 800,
        check: {
          result: "rejected",
          rejection: { reason: "too_many_rejected_rows", rejectedCount: 1, rowCount: 1 },
          rejectedRows: [],
          unreadRows: null,
          unreadLines: [],
          tableDate: null,
          hasNotePer100: false,
        },
      });
      expect(await search()).toMatchObject({ ...found(700), stale: false, working: false });
      expect(countMenuRequests(fetchSpy)).toBe(0);
    });
  });

  describe("最後に確かめてから7日を過ぎたとき", () => {
    beforeEach(() => {
      vi.advanceTimersByTime(7 * day + 1);
    });

    test("9回同時に聞かれても取りに行くのは1回で、終わるまで working と古い値を返すこと", async () => {
      const held = holdPage(site, page(700));
      const answers = await Promise.all(Array.from({ length: 9 }, search));
      expect(answers).toMatchObject(
        answers.map(() => ({ ...found(700), stale: true, working: true })),
      );
      held.release();
      expect(await settle()).toMatchObject({ stale: false, working: false });
      expect(countMenuRequests(fetchSpy)).toBe(1);
    });

    test("表に無い品を聞かれても、確かめ直すこと", async () => {
      expect(await exports.default.search({ shop: "見本食堂", item: "見本うどん" })).toMatchObject({
        reason: "not_on_menu",
      });
      expect(await settle()).toMatchObject({ stale: false });
    });

    test("日付だけが違う同じ中身なら、表を増やさずに期限を7日延ばすこと", async () => {
      site[menuUrl] = page(700, "2040年10月8日");
      const before = await countRows();
      expect(await recheck()).toMatchObject({
        ...found(700),
        stale: false,
        source: {
          checkedAt: "2040-10-08T00:00:00.001Z",
          expiresAt: "2040-10-15T00:00:00.001Z",
        },
      });
      expect(await countRows()).toEqual({ ...before, checks: 2, check_confirmations: 2 });
    });

    test("中身が変わっていたら古い値を返し続け、次は7日後に見て、元に戻っていれば期限を延ばすこと", async () => {
      site[menuUrl] = page(800);
      expect(await recheck()).toMatchObject({ ...found(700), stale: true, working: false });
      site[menuUrl] = page(700);
      vi.advanceTimersByTime(7 * day - 1);
      expect(await search()).toMatchObject({ stale: true, working: false });
      vi.advanceTimersByTime(1);
      expect(await recheck()).toMatchObject({ ...found(700), stale: false });
      expect(countMenuRequests(fetchSpy)).toBe(2);
    });

    describe("取っているあいだに、書いてはいけなくなったとき", () => {
      let held: ReturnType<typeof holdPage>;
      let finishRecheck: () => Promise<void>;
      let before: Record<string, number>;
      beforeEach(async () => {
        before = await countRows();
        finishRecheck = await watchBackgroundWork();
        held = holdPage(site, page(700));
        await search();
        await waitForMenuRequest(fetchSpy);
      });

      test("店を止めたら、確かめた記録を残さないこと", async () => {
        await stop({ scope: "shop", shop: "見本食堂" });
        held.release();
        await finishRecheck();
        expect(await countRows()).toEqual(before);
        expect(await search()).toMatchObject({ reason: "stopped" });
      });

      test("止めてすぐ再開しても書かず、次に聞かれたときに確かめ直すこと", async () => {
        await stop({ scope: "domain", domain: "sample.example" });
        vi.advanceTimersByTime(1000);
        await exports.DeveloperOperations.resume({ scope: "domain", domain: "sample.example" });
        vi.advanceTimersByTime(1000);
        held.release();
        await finishRecheck();
        expect(await countRows()).toEqual(before);
        site[menuUrl] = page(700);
        expect(await recheck()).toMatchObject({ stale: false });
      });

      test("店のドメインを止めて 503 が返っても、取れなかったと記録しないこと", async () => {
        await stop({ scope: "domain", domain: "sample.example" });
        held.release(status(503));
        await finishRecheck();
        expect(await countRows()).toEqual(before);
      });

      test("値を消して再開したら、書かないこと", async () => {
        await exports.DeveloperOperations.erase("見本食堂");
        await exports.DeveloperOperations.resume({ scope: "shop", shop: "見本食堂" });
        const erased = await countRows();
        held.release();
        await finishRecheck();
        expect(erased).toMatchObject({ checks: 0, menus: 0 });
        expect(await countRows()).toEqual(erased);
      });

      test("新しい表が登録されたら、古い表に戻さないこと", async () => {
        site[menuUrl] = page(800);
        await registerServedMenu(800);
        vi.advanceTimersByTime(1000);
        held.release();
        await finishRecheck();
        expect(await countRows()).toEqual({
          ...before,
          menus: 2,
          menu_items: 2,
          menu_item_sizes: 2,
          checks: 2,
          check_confirmations: 2,
        });
        expect(await search()).toMatchObject({ ...found(800), stale: false });
      });

      test("同じ表が登録し直されたら、確かめた記録を重ねないこと", async () => {
        site[menuUrl] = page(700);
        await registerServedMenu(700);
        held.release();
        await finishRecheck();
        expect(await countRows()).toEqual({ ...before, checks: 2, check_confirmations: 2 });
      });

      test("値を消して再開し、登録し直したら、古い結果を書かないこと", async () => {
        await exports.DeveloperOperations.erase("見本食堂");
        await exports.DeveloperOperations.resume({ scope: "shop", shop: "見本食堂" });
        vi.advanceTimersByTime(1000);
        site[menuUrl] = page(800);
        await registerServedMenu(800);
        // 確かめ直しの記録と同じ id になるまで登録する
        await registerServedMenu(800);
        const registered = await countRows();
        held.release();
        await finishRecheck();
        expect(await countRows()).toEqual(registered);
        expect(await search()).toMatchObject({ ...found(800), stale: false });
      });
    });

    describe("転送の途中で通ったホストが、取っているあいだに止まったとき", () => {
      test("書かないこと", async () => {
        const finishRecheck = await watchBackgroundWork();
        site[menuUrl] = redirect("https://hop.www.sample.example/menu");
        site["https://hop.www.sample.example/menu"] = async () => {
          await stop({ scope: "domain", domain: "hop.www.sample.example" });
          return page(700)();
        };
        await search();
        await finishRecheck();
        expect(await countRows()).toMatchObject({ check_confirmations: 1, check_failures: 0 });
      });
    });

    describe("止めてあるホストへ転送されるとき", () => {
      test("そこへ取りに行かず、値は返し続け、1日待ってから確かめ直すこと", async () => {
        const hopUrl = "https://hop.www.sample.example/menu";
        site[menuUrl] = redirect(hopUrl);
        site[hopUrl] = page(700);
        await stop({ scope: "domain", domain: "hop.www.sample.example" });
        const finishRecheck = await watchBackgroundWork();
        await search();
        await finishRecheck();
        expect(listRequestedUrls(fetchSpy)).not.toContainEqual(expect.stringContaining("hop."));
        expect(await search()).toMatchObject({ ...found(700), stale: true, working: false });
        vi.advanceTimersByTime(day);
        expect(await search()).toMatchObject({ working: true });
      });
    });

    describe("止めてあるとき", () => {
      test("取りに行かないこと", async () => {
        await stop({ scope: "shop", shop: "見本食堂" });
        expect(await search()).toMatchObject({ reason: "stopped" });
        expect(listRequestedUrls(fetchSpy)).toEqual([]);
        expect(await countRows()).toMatchObject({ checks: 1 });
      });
    });

    describe("取れないとき", () => {
      test("1日、2日、4日と間を空けて古い値を返し続け、取れたら期限と間隔が戻ること", async () => {
        site[menuUrl] = status(503);
        for (const days of [1, 2, 4]) {
          expect(await recheck()).toMatchObject({ ...found(700), stale: true, working: false });
          vi.advanceTimersByTime(days * day - 1);
          expect(await search()).toMatchObject({ working: false });
          vi.advanceTimersByTime(1);
        }
        site[menuUrl] = page(700);
        expect(await recheck()).toMatchObject({ stale: false });
        vi.advanceTimersByTime(7 * day + 1);
        site[menuUrl] = status(503);
        await recheck();
        vi.advanceTimersByTime(day);
        expect(await search()).toMatchObject({ working: true });
      });
    });

    describe("サイトを取って読む Worker が、深すぎる入れ子のページで落ちるとき", () => {
      beforeEach(async () => {
        vi.spyOn(console, "error").mockReturnValue();
        site[menuUrl] = nestedTooDeep;
        const introspector = await introspectWorkflow(env.RECHECK_MENU);
        await introspector.modifyAll((modifier) => modifier.disableRetryDelays());
        return () => introspector.dispose();
      });

      test("切れたのでなく取れなかったと記録し、1日待ってから確かめ直すこと", async () => {
        expect(await recheck()).toMatchObject({ ...found(700), stale: true, working: false });
        expect(await readStatuses()).toMatchObject([{ failureReason: "source_error" }]);
        vi.advanceTimersByTime(day - 1);
        expect(await search()).toMatchObject({ working: false });
        vi.advanceTimersByTime(1);
        expect(await search()).toMatchObject({ working: true });
      });
    });

    describe("robots.txt が断っているとき", () => {
      beforeEach(async () => {
        site[robotsUrl] = html("User-agent: *\nDisallow: /menu");
        const finishRecheck = await watchBackgroundWork();
        await search();
        await finishRecheck();
      });

      test("表を取らず、30日は値を返さずに待ち、許されたら値を返すこと", async () => {
        site[robotsUrl] = status(404);
        vi.advanceTimersByTime(30 * day - 1);
        expect(await search()).toEqual(stopped);
        expect(countMenuRequests(fetchSpy)).toBe(0);
        vi.advanceTimersByTime(1);
        expect(await search()).toEqual(stopped);
        await vi.waitFor(async () => {
          expect(await search()).toMatchObject({ ...found(700), stale: false });
        });
      });

      test("30日後に robots.txt を読めなければ、値を返さないままにすること", async () => {
        site[robotsUrl] = status(503);
        vi.advanceTimersByTime(30 * day);
        const finishRecheck = await watchBackgroundWork();
        await search();
        await finishRecheck();
        expect(await search()).toEqual(stopped);
        expect(await countRows()).toMatchObject({ check_failures: 2 });
      });
    });

    describe("取っている途中で Durable Object が落ちたとき", () => {
      beforeEach(async () => {
        const held = holdPage(site, page(700));
        await search();
        await waitForMenuRequest(fetchSpy);
        await abortCatalogDurableObject();
        held.release();
      });

      test("聞き直されなくても、同じ確かめ直しが終わり、期限が延びること", async () => {
        await vi.waitFor(async () => {
          expect(await countRows()).toMatchObject({ checks: 2, check_confirmations: 2 });
        });
        expect(await search()).toMatchObject({ ...found(700), stale: false, working: false });
      });
    });

    describe("Workflow を見ているとき", () => {
      let introspector: Awaited<ReturnType<typeof introspectWorkflow>>;
      beforeEach(async () => {
        introspector = await introspectWorkflow(env.RECHECK_MENU);
        return () => introspector.dispose();
      });

      test("9回同時に聞かれても、始める Workflow は1つだけであること", async () => {
        await Promise.all(Array.from({ length: 9 }, search));
        await settle();
        expect(await introspector.get()).toHaveLength(1);
      });
    });

    describe("サイトを取って読む Worker が、1回だけ例外を投げたとき", () => {
      beforeEach(async () => {
        vi.spyOn(console, "error").mockReturnValue();
        const introspector = await introspectWorkflow(env.RECHECK_MENU);
        await introspector.modifyAll((modifier) => modifier.disableRetryDelays());
        return () => introspector.dispose();
      });

      test("取り直して、期限を延ばすこと", async () => {
        site[menuUrl] = vi.fn<Site[string]>(page(700)).mockImplementationOnce(nestedTooDeep);
        expect(await recheck()).toMatchObject({ ...found(700), stale: false });
        expect(countMenuRequests(fetchSpy)).toBe(2);
      });
    });

    describe("取る段が、やり直しても例外で終わるとき", () => {
      beforeEach(async () => {
        vi.spyOn(console, "error").mockReturnValue();
        const introspector = await introspectWorkflow(env.RECHECK_MENU);
        await introspector.modifyAll(async (modifier) => {
          await modifier.disableRetryDelays();
          await modifier.mockStepError({ name: "取って照らして書く" }, new Error("切れた"));
        });
        return () => introspector.dispose();
      });

      test("取れなかったと記録し、1日待つこと", async () => {
        expect(await recheck()).toMatchObject({ ...found(700), stale: true, working: false });
        expect(await readStatuses()).toMatchObject([{ failureReason: "source_error" }]);
        vi.advanceTimersByTime(day - 1);
        expect(await search()).toMatchObject({ working: false });
      });
    });

    describe("失敗を書く段も、店の名前と URL を含む例外で終わるとき", () => {
      let introspector: Awaited<ReturnType<typeof introspectWorkflow>>;
      beforeEach(async () => {
        vi.spyOn(console, "error").mockReturnValue();
        site[menuUrl] = status(503);
        await runInDurableObject(getCatalogDurableObject(env), (_, { storage }) => {
          storage.sql.exec(
            `CREATE TRIGGER fail BEFORE INSERT ON check_failures BEGIN SELECT RAISE(ABORT, '見本食堂 ${menuUrl}'); END`,
          );
        });
        introspector = await introspectWorkflow(env.RECHECK_MENU);
        await introspector.modifyAll((modifier) => modifier.disableRetryDelays());
        return () => introspector.dispose();
      });

      test("Cloudflare に残る Workflow の例外に、店の名前と URL を入れないこと", async () => {
        await search();
        await vi.waitFor(async () => expect(await introspector.get()).toHaveLength(1));
        const [instance] = await introspector.get();
        await instance?.waitForStatus("errored");
        expect(await instance?.getError()).toEqual({
          name: "Error",
          message: "例外が起き、もとの例外は知らせてある",
        });
      });
    });

    describe("同じ確かめ直しの結果が、もう1度届いたとき", () => {
      let started: StartedRecheck;
      beforeEach(async () => {
        started = { checkId: 2, menuId: 1, startedAt: Date.now() };
        await recheck();
      });

      test("先に書いた結果を変えないこと", async () => {
        const before = await countRows();
        await getCatalogDurableObject(env).finishRecheck(started, changedReading);
        await getCatalogDurableObject(env).recordRecheckFailure(started);
        expect(await countRows()).toEqual(before);
        expect(await search()).toMatchObject({ stale: false });
      });
    });

    describe("値を消して登録し直した店で、同じ番号の新しい確かめ直しが途中のとき", () => {
      let forgotten: StartedRecheck;
      beforeEach(async () => {
        forgotten = { checkId: 2, menuId: 1, startedAt: Date.now() };
        await recheck();
        await exports.DeveloperOperations.erase("見本食堂");
        await exports.DeveloperOperations.resume({ scope: "shop", shop: "見本食堂" });
        vi.advanceTimersByTime(1000);
        await registerServedMenu(700);
        vi.advanceTimersByTime(7 * day + 1);
        holdPage(site, page(700));
        await search();
      });

      test("消す前の確かめ直しの結果が届いても、新しい確かめ直しを終わらせないこと", async () => {
        const before = await countRows();
        expect(before).toMatchObject({ checks: 2, check_confirmations: 1 });
        await getCatalogDurableObject(env).finishRecheck(forgotten, changedReading);
        expect(await countRows()).toEqual(before);
        expect(await search()).toMatchObject({ ...found(700), stale: true, working: true });
      });
    });

    describe("始めてから10分がたつ前のとき", () => {
      test("始め直さずに working を返し、10分たったら切れたとみなして始め直すこと", async () => {
        holdPage(site, page(700));
        await search();
        vi.advanceTimersByTime(10 * 60 * 1000 - 1);
        expect(await search()).toMatchObject({ working: true });
        expect(await countRows()).toMatchObject({ checks: 2 });
        vi.advanceTimersByTime(1);
        expect(await search()).toMatchObject({ working: true });
        expect(await countRows()).toMatchObject({ checks: 3 });
      });
    });

    describe("確かめ直しが途中で消えたとき", () => {
      beforeEach(() => interruptRecheck(site, fetchSpy));

      test("次に聞かれたときに確かめ直すこと", async () => {
        site[menuUrl] = page(700);
        expect(await recheck()).toMatchObject({ stale: false });
      });

      test("続けて2回切れたら、1日待ってから確かめ直すこと", async () => {
        await interruptRecheck(site, fetchSpy);
        site[menuUrl] = page(700);
        expect(await search()).toMatchObject({ ...found(700), stale: true, working: false });
        vi.advanceTimersByTime(day);
        expect(await recheck()).toMatchObject({ stale: false });
      });
    });
  });

  describe("4つの店が続けて期限切れになったとき", () => {
    test("4つめは始めずに working を false で返し、空いてから聞かれたら始めること", async () => {
      const others = ["見本亭", "見本屋", "見本カフェ"];
      for (const [index, shop] of others.entries()) {
        const url = `https://other${index}.example/menu`;
        site[url] = page(700);
        await registerMenu({ shop, url, kcal: 700, contentHash: await readContentHash(shop, url) });
      }
      vi.advanceTimersByTime(7 * day + 1);
      const held = holdPage(site, page(700));
      holdPage(site, page(700), "https://other0.example/menu");
      holdPage(site, page(700), "https://other1.example/menu");
      const answers = [await search()];
      for (const shop of others) {
        answers.push(await exports.default.search({ shop, item: "見本丼" }));
      }
      expect(answers).toMatchObject([true, true, true, false].map((working) => ({ working })));
      expect(await countRows()).toMatchObject({ checks: 7 });
      held.release();
      await settle();
      expect(await exports.default.search({ shop: "見本カフェ", item: "見本丼" })).toMatchObject({
        working: true,
      });
    });
  });

  describe("開発者が状態を見たとき", () => {
    test("期限内の店は確かめた日と表の場所だけが付き、表の無い店は出ないこと", async () => {
      await seedShop({ name: "表の無い食堂" });
      expect(await readStatuses()).toEqual([fresh]);
    });

    test("店・ドメイン・全体のどれで止めても、止めていると出し、再開すると消えること", async () => {
      const targets: StopTarget[] = [
        { scope: "shop", shop: "見本食堂" },
        { scope: "domain", domain: "sample.example" },
        { scope: "service" },
      ];
      for (const target of targets) {
        await stop(target);
        expect(await readStatuses()).toEqual([{ ...fresh, isStopped: true }]);
        await exports.DeveloperOperations.resume(target);
        expect(await readStatuses()).toEqual([fresh]);
      }
    });

    test("中身が変わった店は、次に取れなくても読み直しが要ると出続け、登録すると消えること", async () => {
      vi.advanceTimersByTime(7 * day + 1);
      site[menuUrl] = page(800);
      await recheck();
      expect(await readStatuses()).toEqual([
        { ...needingReading, failureReason: "content_changed" },
      ]);
      vi.advanceTimersByTime(7 * day);
      site[menuUrl] = status(503);
      await recheck();
      expect(await readStatuses()).toEqual([{ ...needingReading, failureReason: "source_error" }]);
      site[menuUrl] = page(800);
      await registerServedMenu(800);
      expect(await readStatuses()).toEqual([{ ...fresh, checkedAt: new Date().toISOString() }]);
    });

    test("元の中身に戻ったら、読み直しが要ると出なくなること", async () => {
      vi.advanceTimersByTime(7 * day + 1);
      site[menuUrl] = page(800);
      await recheck();
      vi.advanceTimersByTime(7 * day);
      site[menuUrl] = page(700);
      await recheck();
      expect(await readStatuses()).toMatchObject([{ needsReading: false, failureReason: null }]);
    });
  });
});

const day = 86_400_000;
const menuUrl = "https://www.sample.example/menu";
const robotsUrl = "https://www.sample.example/robots.txt";
const stopped = {
  answer: "not_found",
  reason: "stopped",
  shop: "見本食堂",
  retryAfterSeconds: null,
};

const fresh = {
  shop: "見本食堂",
  domains: ["www.sample.example"],
  url: menuUrl,
  checkedAt: "2040-10-01T00:00:00.000Z",
  isStale: false,
  isStopped: false,
  isRetracted: false,
  needsReading: false,
  failureReason: null,
};

const needingReading = { ...fresh, isStale: true, needsReading: true };

const found = (kcal: number) => ({ answer: "found", items: [{ sizes: [{ kcal }] }] });

const page = (kcal: number, date = "2040年10月1日") =>
  html(`<p>${date} 現在</p>${"<p>見本の案内の文</p>".repeat(8)}<p>見本丼 ${kcal}</p>`);

const changedReading: RecheckReading = {
  type: "Success",
  value: { contentHash: "0".repeat(64), passedHosts: [] },
};

const holdPage = (site: Site, respond: () => Response, url = menuUrl) => {
  const held = Promise.withResolvers<() => Response>();
  site[url] = async () => (await held.promise)();
  return { release: (released = respond) => held.resolve(released) };
};

const registerServedMenu = async (kcal: number) => {
  const contentHash = await readContentHash("見本食堂", menuUrl);
  vi.mocked(fetch).mockClear();
  return registerMenu({ shop: "見本食堂", url: menuUrl, contentHash, kcal });
};

const countMenuRequests = (spy: MockInstance<typeof fetch>): number =>
  listRequestedUrls(spy).filter((url) => url === menuUrl).length;

const waitForMenuRequest = (spy: MockInstance<typeof fetch>): Promise<void> =>
  vi.waitFor(() => expect(countMenuRequests(spy)).toBe(1));

const search = async (): Promise<SearchAnswer> =>
  exports.default.search({ shop: "見本食堂", item: "見本丼" });

const readStatuses = async () => (await exports.DeveloperOperations.status()).shops;

const settle = async (): Promise<SearchAnswer> => {
  const answer = await search();
  return "working" in answer && answer.working ? settle() : answer;
};

const recheck = async (): Promise<SearchAnswer> => {
  expect(await search()).toMatchObject({ working: true });
  return settle();
};

const interruptRecheck = (site: Site, fetchSpy: MockInstance<typeof fetch>): Promise<void> =>
  interruptBackgroundWork(env.RECHECK_MENU, async () => {
    fetchSpy.mockClear();
    holdPage(site, page(700));
    expect(await search()).toMatchObject({ working: true });
    await waitForMenuRequest(fetchSpy);
  });

const stop = (target: StopTarget) => exports.DeveloperOperations.stop(target, "requested");
