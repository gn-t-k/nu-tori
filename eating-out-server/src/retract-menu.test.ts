import { reset } from "cloudflare:test";
import { exports } from "cloudflare:workers";
import { beforeEach, describe, expect, test, vi } from "vitest";
import type { SearchAnswer } from "./domain/search-answer";
import { countRows } from "./testing/count-rows";
import { readContentHash, registerMenu } from "./testing/register-menu";
import { seedShop } from "./testing/seed-shop";
import { html, serveSites, type Site } from "./testing/serve-sites";
import { watchBackgroundWork } from "./testing/watch-background-work";

describe("表の取り消し", () => {
  let site: Site;
  beforeEach(async () => {
    await reset();
    vi.useFakeTimers({ toFake: ["Date"], now: new Date("2040-10-01T00:00:00Z") });
    site = { [menuUrl]: page(700) };
    serveSites(site);
    return () => vi.useRealTimers();
  });

  describe("表が1つだけのとき", () => {
    beforeEach(async () => {
      await registerServedMenu(700);
    });

    test("取り消した表の登録日と品の数を返し、公表が無いとは答えず、聞き直しを勧めないこと", async () => {
      expect(await retract()).toEqual({
        result: "retracted",
        shop: "見本食堂",
        retracted: {
          registeredAt: "2040-10-01T00:00:00.000Z",
          checkedAt: "2040-10-01T00:00:00.000Z",
          itemCount: 1,
        },
        next: null,
      });
      expect(await search()).toEqual({
        answer: "not_found",
        reason: "value_rejected",
        shop: "見本食堂",
        retryAfterSeconds: null,
      });
    });

    test("状態に取り消したと出し、返す表が無いことが分かること", async () => {
      await retract();
      expect(await readStatuses()).toEqual([
        {
          shop: "見本食堂",
          domains: ["www.sample.example"],
          url: menuUrl,
          checkedAt: null,
          isStale: false,
          isStopped: false,
          isRetracted: true,
          needsReading: true,
          failureReason: null,
        },
      ]);
    });

    test("もう一度取り消すと、取り消す表が無いと答えること", async () => {
      await retract();
      expect(await retract()).toEqual({ result: "no_menu", shop: "見本食堂" });
    });

    test("同じ中身を同じ行で登録し直すと断り、何も書かないこと", async () => {
      await retract();
      const before = await countRows();
      expect(await registerServedMenu(700)).toEqual({
        result: "refused",
        failure: { reason: "retracted" },
      });
      expect(await countRows()).toEqual(before);
    });

    test("同じ中身でも読み取った行が違えば受け、その日を値の始まりにすること", async () => {
      await retract();
      vi.advanceTimersByTime(day);
      expect(await registerServedMenu(710)).toMatchObject({ result: "registered", menu: "added" });
      expect(await search()).toMatchObject({
        stale: false,
        items: [
          {
            sizes: [
              {
                kcal: 710,
                firstRegisteredAt: "2040-10-02T00:00:00.000Z",
                valuesChangedAt: "2040-10-02T00:00:00.000Z",
              },
            ],
          },
        ],
      });
      expect(await readStatuses()).toMatchObject([{ isRetracted: false, needsReading: false }]);
    });

    test("行が同じでも、中身が変わっていれば受けること", async () => {
      await retract();
      site[menuUrl] = page(700, "営業時間を変えました");
      expect(await registerServedMenu(700)).toMatchObject({ result: "registered" });
    });

    test("値を消したあとに同じ表を登録すると受けること", async () => {
      await retract();
      await exports.DeveloperOperations.erase("見本食堂");
      await exports.DeveloperOperations.resume({ scope: "shop", shop: "見本食堂" });
      vi.advanceTimersByTime(1);
      expect(await registerServedMenu(700)).toMatchObject({ result: "registered" });
    });

    test("止めた店の表も取り消せること", async () => {
      await exports.DeveloperOperations.stop({ scope: "shop", shop: "見本食堂" }, "operator");
      expect(await retract()).toMatchObject({ result: "retracted" });
    });
  });

  describe("前の表があるとき", () => {
    beforeEach(async () => {
      await registerServedMenu(700);
      vi.advanceTimersByTime(day);
      site[menuUrl] = page(800);
      await registerServedMenu(800);
      vi.advanceTimersByTime(day);
    });

    test("代わりに前の表が返ることを、何も変えずに見られること", async () => {
      const before = await countRows();
      expect(await exports.DeveloperOperations.previewRetraction("見本食堂")).toEqual({
        result: "retracted",
        shop: "見本食堂",
        retracted: {
          registeredAt: "2040-10-02T00:00:00.000Z",
          checkedAt: "2040-10-02T00:00:00.000Z",
          itemCount: 1,
        },
        next: {
          registeredAt: "2040-10-01T00:00:00.000Z",
          checkedAt: "2040-10-01T00:00:00.000Z",
          itemCount: 1,
        },
      });
      expect(await countRows()).toEqual(before);
      expect(await search()).toMatchObject({ ...found(800), stale: false });
    });

    test("確かめてから7日以内でも、前の表を期限切れとして返すこと", async () => {
      await retract();
      expect(await readStatuses()).toMatchObject([
        { isRetracted: true, isStale: true, needsReading: true, failureReason: null },
      ]);
      expect(await search()).toMatchObject({
        stale: true,
        source: { expiresAt: "2040-10-03T00:00:00.000Z" },
        items: [
          {
            sizes: [
              {
                kcal: 700,
                firstRegisteredAt: "2040-10-01T00:00:00.000Z",
                valuesChangedAt: "2040-10-01T00:00:00.000Z",
              },
            ],
          },
        ],
      });
    });

    test("前の表の中身にサイトが戻っていれば、確かめ直して期限内に戻すこと", async () => {
      await retract();
      site[menuUrl] = page(700);
      const finishWork = await watchBackgroundWork();
      expect(await search()).toMatchObject({ stale: true, working: true });
      await finishWork();
      expect(await search()).toMatchObject({ ...found(700), stale: false });
      expect(await readStatuses()).toMatchObject([{ isRetracted: false }]);
    });
  });

  describe("同じ中身を読み直して、違う値で登録し直していたとき", () => {
    beforeEach(async () => {
      await registerServedMenu(700);
      vi.advanceTimersByTime(day);
      await registerServedMenu(710);
    });

    test("読み直す前の表も一緒に取り消し、代わりに返さないこと", async () => {
      expect(await exports.DeveloperOperations.previewRetraction("見本食堂")).toMatchObject({
        next: null,
      });
      expect(await retract()).toMatchObject({
        retracted: { registeredAt: "2040-10-02T00:00:00.000Z" },
        next: null,
      });
      expect(await search()).toMatchObject({ answer: "not_found", reason: "value_rejected" });
    });

    test("一緒に取り消した前の表は登録し直せて、取り消した読み間違いは断ること", async () => {
      await retract();
      expect(await registerServedMenu(710)).toMatchObject({ failure: { reason: "retracted" } });
      expect(await registerServedMenu(700)).toMatchObject({ result: "registered" });
    });

    test("もう一度読み直して登録した表も、取り消せること", async () => {
      await retract();
      vi.advanceTimersByTime(day);
      await registerServedMenu(720);
      expect(await retract()).toMatchObject({ result: "retracted", next: null });
      expect(await search()).toMatchObject({ reason: "value_rejected" });
    });

    test("ほかの店の表は、同じ中身でも取り消さないこと", async () => {
      const contentHash = await readContentHash("見本食堂", menuUrl);
      await registerMenu({ shop: "見本亭", url: "https://tei.example/", contentHash, kcal: 900 });
      await retract();
      const answer = await exports.default.search({ shop: "見本亭", item: "見本丼" });
      expect(answer).toMatchObject(found(900));
    });
  });

  describe("サイトが前の中身に戻り、同じ表を登録し直していたとき", () => {
    beforeEach(async () => {
      for (const kcal of [700, 800, 700]) {
        site[menuUrl] = page(kcal);
        await registerServedMenu(kcal);
        vi.advanceTimersByTime(day);
      }
    });

    test("あいだの表だけを代わりに返し、続けて取り消しても、いちばん古い表を返さないこと", async () => {
      expect(await retract()).toMatchObject({
        retracted: { registeredAt: "2040-10-03T00:00:00.000Z" },
        next: { registeredAt: "2040-10-02T00:00:00.000Z" },
      });
      expect(await search()).toMatchObject({ ...found(800), stale: true });
      expect(await retract()).toMatchObject({ result: "retracted", next: null });
      expect(await search()).toMatchObject({ reason: "value_rejected" });
    });
  });

  describe("確かめ直しが取っているあいだに取り消したとき", () => {
    let release: () => void;
    let finishWork: () => Promise<void>;
    let before: Record<string, number>;
    beforeEach(async () => {
      await registerServedMenu(700);
      before = await countRows();
      vi.advanceTimersByTime(7 * day + 1);
      const held = Promise.withResolvers<void>();
      release = held.resolve;
      site[menuUrl] = () => held.promise.then(page(700));
      finishWork = await watchBackgroundWork();
      await search();
      await retract();
    });

    test("確かめの記録を足さず、取り消したままにすること", async () => {
      release();
      await finishWork();
      expect(await countRows()).toEqual({ ...before, menu_retractions: 1 });
      expect(await search()).toMatchObject({ reason: "value_rejected" });
    });

    test("別の行で登録し直したら、その表だけを返すこと", async () => {
      vi.advanceTimersByTime(1);
      await registerHeldMenu(710);
      release();
      await finishWork();
      expect(await countRows()).toMatchObject({ checks: 2, check_confirmations: 2 });
      expect(await search()).toMatchObject({ ...found(710), stale: false });
    });
  });

  describe("登録と同時に取り消したとき", () => {
    test("どちらが先でも、取り消した表に確かめの記録を足さないこと", async () => {
      await registerServedMenu(700);
      const contentHash = await readContentHash("見本食堂", menuUrl);
      await Promise.all([
        registerMenu({ shop: "見本食堂", url: menuUrl, contentHash, kcal: 700 }),
        retract(),
      ]);
      expect(await search()).toMatchObject({ reason: "value_rejected" });
    });
  });

  describe("登録の無い店のとき", () => {
    test("登録が無いと答えること", async () => {
      expect(await retract()).toEqual({ result: "unknown_shop" });
    });

    test("名前だけの店は、取り消す表が無いと答えること", async () => {
      await seedShop({ name: "見本食堂" });
      expect(await retract()).toEqual({ result: "no_menu", shop: "見本食堂" });
    });
  });
});

const day = 86_400_000;
const menuUrl = "https://www.sample.example/menu";

const found = (kcal: number) => ({ answer: "found", items: [{ sizes: [{ kcal }] }] });

const page = (kcal: number, notice = "見本の案内の文") =>
  html(`${`<p>${notice}</p>`.repeat(8)}<p>見本丼 ${kcal}</p>`);

const registerServedMenu = async (kcal: number) =>
  registerMenu({
    shop: "見本食堂",
    url: menuUrl,
    contentHash: await readContentHash("見本食堂", menuUrl),
    kcal,
  });

const registerHeldMenu = (kcal: number) => registerMenu({ shop: "見本食堂", url: menuUrl, kcal });

const retract = () => exports.DeveloperOperations.retract("見本食堂");

const search = async (): Promise<SearchAnswer> =>
  exports.default.search({ shop: "見本食堂", item: "見本丼" });

const readStatuses = async () => (await exports.DeveloperOperations.status()).shops;
