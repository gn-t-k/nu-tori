import type { ErrorEvent } from "@sentry/cloudflare";
import {
  createExecutionContext,
  env,
  reset,
  runInDurableObject,
  waitOnExecutionContext,
} from "cloudflare:test";
import { exports } from "cloudflare:workers";
import { beforeEach, describe, expect, type Mock, type MockInstance, test, vi } from "vitest";
import developerWorker from "../developer-worker";
import { mockHandleDeveloperRequestError } from "../developer-worker/handle-developer-request/handle-developer-request.mock";
import { mockCreateShopIdentifierOk } from "./anthropic/create-shop-identifier/create-shop-identifier.mock";
import { DeveloperOperations } from "./developer-operations";
import type { CheckFailureReason } from "./domain/check-failure-reason";
import type { ShopIdentifier } from "./domain/shop-identifier";
import { getCatalogDurableObject } from "./durable-object/get-catalog-durable-object";
import { mockGetCatalogDurableObjectError } from "./durable-object/get-catalog-durable-object.mock";
import { EatingOut } from "./eating-out";
import { createSource } from "./testing/create-source";
import { readSentEvents } from "./testing/read-sent-events";
import { readContentHash, registerMenu } from "./testing/register-menu";
import { seedShop } from "./testing/seed-shop";
import { html, nestedTooDeep, serveSites, type Site, status } from "./testing/serve-sites";
import { watchBackgroundWork } from "./testing/watch-background-work";

describe("開発者に知らせること", () => {
  let site: Site;
  let fetchSpy: MockInstance<typeof fetch>;
  let logSpy: MockInstance<typeof console.error>;
  let identify: Mock<ShopIdentifier["identify"]>;
  beforeEach(async () => {
    await reset();
    Object.assign(env, { SENTRY_DSN: dsn });
    vi.useFakeTimers({ toFake: ["Date"], now: noonInJapan });
    site = { [menuUrl]: page, [otherUrl]: page };
    fetchSpy = serveSites(site);
    logSpy = vi.spyOn(console, "error").mockReturnValue();
    identify = vi.fn<ShopIdentifier["identify"]>();
    mockCreateShopIdentifierOk({ identify });
    return () => vi.useRealTimers();
  });

  const readEvents = () => readSentEvents(fetchSpy);

  describe("店の名前と URL を含む、想定していない例外が起きたとき", () => {
    test("検索と開発者の操作の途中なら、種類と場所だけを1回送ること", async () => {
      await seedShop({ name: "見本食堂", menus: [oldMenu] });
      await execSql(failingTrigger("menu_retractions"));
      const finishWork = await watchBackgroundWork();
      const context = createExecutionContext();
      const operations = new DeveloperOperations(context, env);
      const outcome = await operations.retract("見本食堂").then(
        () => "取り消した",
        () => "失敗した",
      );
      expect(outcome).toBe("失敗した");
      await finishWork();
      await waitOnExecutionContext(context);
      const { text, events } = await readEvents();
      expect(events).toMatchObject([
        {
          environment: "test",
          tags: { service: "eating-out" },
          fingerprint: ["{{ default }}", "test", "eating-out"],
          exception: { values: [{ type: "Error" }] },
        },
      ]);
      expect(listFunctions(events)).toContain("CatalogDurableObjectBase.retract");
      expectNoSecrets(text);
    });

    test("確かめ直しの途中なら、終わるまでに送ること", async () => {
      await registerExpiredShop();
      await execSql(failingTrigger("check_confirmations"));
      await runInBackground(() => search("見本食堂"));
      const { text, events } = await readEvents();
      expect(events).toHaveLength(1);
      expectNoSecrets(text);
      expect(logSpy.mock.calls).toEqual([
        [
          "裏の作業の途中で落ちた",
          {
            type: "Error",
            sqliteCode: "SQLITE_CONSTRAINT_TRIGGER",
            places: expect.arrayContaining([
              expect.stringMatching(/^recordRecheck \(.+\.ts:\d+:\d+\)$/u),
            ]),
          },
        ],
      ]);
      expectNoSecrets(JSON.stringify(logSpy.mock.calls));
    });

    test("見分けの途中なら、終わるまでに送ること", async () => {
      identify.mockRejectedValue(createLeakyError());
      await runInBackground(() => search("見本食堂"));
      const { text, events } = await readEvents();
      expect(events).toMatchObject([{ exception: { values: [{ type: "TypeError" }] } }]);
      expectNoSecrets(text);
      expect(logSpy.mock.calls).toEqual([
        [
          "店の見分けに失敗した",
          {
            type: "TypeError",
            places: expect.arrayContaining([expect.stringMatching(/^createLeakyError \(/u)]),
          },
        ],
      ]);
      expectNoSecrets(JSON.stringify(logSpy.mock.calls));
    });

    test("店のサイトを取って読む Worker の中なら、本体から送ること", async () => {
      site[menuUrl] = nestedTooDeep;
      const context = createExecutionContext();
      const operations = new DeveloperOperations(context, env);
      await operations.readSource({ shop: "見本食堂", ...source });
      await waitOnExecutionContext(context);
      const { text, events } = await readEvents();
      expect(events).toMatchObject([{ exception: { values: [{ type: "RangeError" }] } }]);
      expectNoSecrets(text);
      expectNoSecrets(JSON.stringify(logSpy.mock.calls));
    });
  });

  describe("Durable Object に届く前に落ちたとき", () => {
    beforeEach(() => {
      mockGetCatalogDurableObjectError(createLeakyError());
    });

    test("検索の入口から送ること", async () => {
      const context = createExecutionContext();
      const entrypoint = new EatingOut(context, env);
      expect(() => entrypoint.search({ shop: "見本食堂", item: "見本丼" })).toThrow(TypeError);
      await waitOnExecutionContext(context);
      const { text, events } = await readEvents();
      expect(events).toMatchObject([{ exception: { values: [{ type: "TypeError" }] } }]);
      expectNoSecrets(text);
    });
  });

  describe("開発者の入口の Worker で落ちたとき", () => {
    beforeEach(() => {
      mockHandleDeveloperRequestError(createLeakyError());
    });

    test("種類と場所だけを送り、要求の中身も鍵も送らないこと", async () => {
      await expect(requestDeveloperWorker()).rejects.toThrow(TypeError);
      const { text, events } = await readEvents();
      expect(events).toMatchObject([
        { tags: { service: "eating-out" }, exception: { values: [{ type: "TypeError" }] } },
      ]);
      expectNoSecrets(text);
      expect(text).not.toMatch(/test-stop-key|eating-out-developer/u);
    });
  });

  describe("AI が答えなかったとき", () => {
    test("鍵・残高・上限のせいなら知らせること", async () => {
      for (const [index, errorType] of accountErrorTypes.entries()) {
        identify.mockResolvedValue({ result: "failed", errorType, usage: undefined });
        await runInBackground(() => search(`見本屋${index}`));
      }
      const { text, events } = await readEvents();
      expect(listTypes(events)).toEqual(accountErrorTypes.map(() => "EatingOutAiAccountRefused"));
      expectNoSecrets(text);
    });

    test("混んでいたか、答えを読めなかったか、時間切れなら知らせないこと", async () => {
      for (const [index, errorType] of passingErrorTypes.entries()) {
        identify.mockResolvedValue({ result: "failed", errorType, usage: undefined });
        await runInBackground(() => search(`見本屋${index}`));
      }
      expect((await readEvents()).events).toEqual([]);
    });
  });

  describe("1日の見分けの上限に近いとき", () => {
    beforeEach(() => {
      identify.mockResolvedValue({ result: "answered", shops: [], usage });
    });

    test("99回めでは知らせず、100回めで1回だけ知らせ、翌日にまた届いたら知らせること", async () => {
      await seedAiCalls(98);
      await runInBackground(() => search("見本屋1"));
      expect((await readEvents()).events).toEqual([]);
      await runInBackground(() => search("見本屋2"));
      await search("見本屋3");
      expect(listTypes((await readEvents()).events)).toEqual(["EatingOutDailyLookupLimitReached"]);
      vi.advanceTimersByTime(day);
      await seedAiCalls(99);
      await runInBackground(() => search("見本屋4"));
      const { text, events } = await readEvents();
      expect(events).toHaveLength(2);
      expectNoSecrets(text);
    });
  });

  describe("確かめ直しが取れないとき", () => {
    beforeEach(async () => {
      await registerExpiredShop();
      await registerExpiredShop("見本亭", otherUrl);
      site[menuUrl] = status(503);
      site[otherUrl] = status(503);
    });

    test("その日の5回めまで失敗したら、登録で落ちた表が多くても、1日に1回だけ知らせること", async () => {
      await seedFailures(8, "value_rejected");
      await seedFailures(4, "source_error");
      await runInBackground(() => search("見本食堂"));
      await runInBackground(() => search("見本亭"));
      const { text, events } = await readEvents();
      expect(listTypes(events)).toEqual(["EatingOutRechecksFailing"]);
      expectNoSecrets(text);
    });

    test("前の日の失敗は数えないこと", async () => {
      await seedFailures(4, "source_error", new Date(noonInJapan.getTime() - day));
      await runInBackground(() => search("見本食堂"));
      expect((await readEvents()).events).toEqual([]);
    });

    test("robots.txt の断りと、表が変わったことは、失敗に数えないこと", async () => {
      await seedFailures(2, "robots_disallowed");
      await seedFailures(2, "content_changed");
      await runInBackground(() => search("見本食堂"));
      expect((await readEvents()).events).toEqual([]);
    });

    test("確かめられた店が多ければ知らせず、その日の登録は、確かめられた店に数えないこと", async () => {
      site[otherUrl] = page;
      await seedFailures(3, "source_error");
      await registerMenu({ shop: "見本屋", url: "https://other.example/menu", kcal: 700 });
      await runInBackground(() => search("見本食堂"));
      expect((await readEvents()).events).toEqual([]);
      await seedFailures(1, "robots_unreachable");
      await runInBackground(() => search("見本亭"));
      expect((await readEvents()).events).toEqual([]);
    });
  });
});

const day = 86_400_000;
const dsn = "https://key@sentry.invalid/1";
const noonInJapan = new Date("2040-10-08T12:00:00+09:00");
const menuUrl = "https://www.sample.example/menu.js";
const otherUrl = "https://tei.example/menu";
const page = html(`${"<p>見本の案内の文</p>".repeat(8)}<p>見本丼 700</p>`);
const usage = { inputTokens: 1200, outputTokens: 80 };
const oldMenu = { readAt: "2040-10-01T00:00:00Z", items: [] };
const secrets = /見本|sample|tei\.|menu\.js/iu;
const leakyMessage = `見本食堂 を読めない: ${menuUrl}\n    at 見本食堂 (${menuUrl}:1:2)\n    at SampleShop (www.sample.example/menu/list.js:1:2)`;
const createLeakyError = () => new TypeError(leakyMessage);
const accountErrorTypes = [
  "authentication_error",
  "billing_error",
  "permission_error",
  "invalid_request_error",
  "enforced_spend_limit_reached",
  "contract_spend_limit_reached",
];
const passingErrorTypes = ["rate_limit_error", "overloaded_error", "aborted", "connection_error"];

const source = createSource(menuUrl);

const search = (shop: string) => exports.default.search({ shop, item: "見本丼" });

const runInBackground = async (start: () => Promise<unknown>): Promise<void> => {
  const finishWork = await watchBackgroundWork();
  await start();
  await finishWork();
};

const requestDeveloperWorker = async () => {
  const context = createExecutionContext();
  const request = new Request("https://eating-out-developer.example/operations?shop=見本食堂", {
    method: "POST",
    headers: { Authorization: "Bearer test-stop-key" },
    body: "見本食堂",
  });
  const handled = Reflect.apply(developerWorker.fetch, undefined, [request, env, context]);
  try {
    return await handled;
  } finally {
    await waitOnExecutionContext(context);
  }
};

const registerExpiredShop = async (shop = "見本食堂", url = menuUrl): Promise<void> => {
  vi.setSystemTime(noonInJapan.getTime() - 8 * day);
  await registerMenu({ shop, url, kcal: 700, contentHash: await readContentHash(shop, url) });
  vi.setSystemTime(noonInJapan);
};

const seedFailures = async (
  count: number,
  reason: CheckFailureReason,
  failedAt = new Date(),
): Promise<void> => {
  const failures = Array.from({ length: count }, () => ({
    reason,
    failedAt: failedAt.toISOString(),
  }));
  await seedShop({ name: `${reason}の食堂${count}`, failures });
};

const seedAiCalls = (count: number): Promise<void> =>
  execSql(
    `WITH RECURSIVE numbers (n) AS (SELECT 1 UNION ALL SELECT n + 1 FROM numbers WHERE n < ${count}) INSERT INTO ai_calls (purpose, model, called_at) SELECT 'identify_shop', 'test-model', ${Date.now()} FROM numbers`,
  );

const failingTrigger = (table: string): string =>
  `CREATE TRIGGER fail BEFORE INSERT ON ${table} BEGIN SELECT RAISE(ABORT, '${leakyMessage}'); END`;

const execSql = (query: string): Promise<void> =>
  runInDurableObject(getCatalogDurableObject(env), (_, { storage }) => {
    storage.sql.exec(query);
  });

const listTypes = (events: readonly ErrorEvent[]) =>
  events.flatMap(({ exception }) => exception?.values?.map(({ type }) => type) ?? []);

const listFunctions = (events: readonly ErrorEvent[]) =>
  events.flatMap(
    ({ exception }) =>
      exception?.values?.flatMap(
        ({ stacktrace }) => stacktrace?.frames?.map((frame) => frame.function) ?? [],
      ) ?? [],
  );

const expectNoSecrets = (text: string): void => expect(text).not.toMatch(secrets);
