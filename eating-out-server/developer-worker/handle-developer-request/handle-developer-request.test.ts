import { reset } from "cloudflare:test";
import { exports } from "cloudflare:workers";
import { beforeEach, describe, expect, test } from "vitest";
import { z } from "zod";
import {
  cell,
  createSampleTable,
} from "../../src/domain/check-menu-rows/testing/create-sample-table";
import { seedShop } from "../../src/testing/seed-shop";
import { pdf, serveSites } from "../../src/testing/serve-sites";
import type { ConfiguredKeys } from "../list-held-keys";
import { handleDeveloperRequest } from "./index";

describe("開発者の入口", () => {
  let configured: ConfiguredKeys;
  let fetchSpy: ReturnType<typeof serveSites>;
  beforeEach(async () => {
    fetchSpy = serveSites({ [sourceInput.url]: pdf(sampleTable.pages) });
    await reset();
    await seedShop({ name: "テスト食堂", domains: ["group.example"] });
    configured = { stop: "test-stop-key", grow: "test-grow-key" };
  });

  describe("鍵が2つとも置いてあるとき", () => {
    test("止める鍵で止められ、当たった店が返ること", async () => {
      const response = await send("test-stop-key", "stop", {
        target: { scope: "shop", shop: "テスト食堂" },
      });
      expect(response).toEqual({
        status: 200,
        body: { changed: true, affectedShops: ["テスト食堂"] },
      });
      expect(await searchReason()).toBe("stopped");
    });

    test("止める鍵で、値を消すことと巻き添えを見ることができること", async () => {
      expect(await send("test-stop-key", "erase", { shop: "テスト食堂" })).toMatchObject({
        status: 200,
        body: { changed: true },
      });
      expect(await send("test-stop-key", "previewStop", { target: { scope: "service" } })).toEqual({
        status: 200,
        body: { affectedShops: ["テスト食堂"] },
      });
    });

    test("止める鍵で、表を取り消すことと、取り消す表を見ることができること", async () => {
      await seedShop({
        name: "見本食堂",
        menus: [{ readAt: "2026-10-01T00:00:00Z", items: [{ name: "見本丼", sizes: [] }] }],
      });
      const previewed = await send("test-stop-key", "previewRetraction", { shop: "見本食堂" });
      expect(previewed).toMatchObject({
        status: 200,
        body: { result: "retracted", retracted: { itemCount: 1 } },
      });
      expect(await send("test-stop-key", "retract", { shop: "見本食堂" })).toEqual(previewed);
      expect(await send("test-stop-key", "retract", { shop: "見本食堂" })).toMatchObject({
        body: { result: "no_menu" },
      });
    });

    test("止める鍵で、店ごとの状態と AI の費用を見ることができること", async () => {
      expect(await send("test-stop-key", "status", {})).toEqual({
        status: 200,
        body: {
          shops: [],
          aiSpending: {
            research: {
              first: { dollars: 0, dollarsPerMonth: 3.1 },
              again: { dollars: 0, dollarsPerMonth: 6.2 },
            },
            searches: { today: 0, perDay: 10 },
            identification: { dollars: 0, callsToday: 0, callsPerDay: 100 },
          },
        },
      });
    });

    test("止める鍵では再開できず、止まったままになること", async () => {
      await send("test-stop-key", "stop", { target: { scope: "service" } });
      expect(await send("test-stop-key", "resume", { target: { scope: "service" } })).toMatchObject(
        { status: 403 },
      );
      expect(await searchReason()).toBe("stopped");
    });

    test("増やす鍵で、止めることも再開することもできること", async () => {
      await send("test-grow-key", "stop", { target: { scope: "service" } });
      expect(await send("test-grow-key", "resume", { target: { scope: "service" } })).toMatchObject(
        { status: 200, body: { changed: true } },
      );
      expect(await searchReason()).toBe("not_published");
    });

    test("違う鍵と、長さの違う鍵と、鍵の無い要求を 401 にし、止めないこと", async () => {
      const statuses = await Promise.all(
        ["test-stop-kex", "test-stop-key-longer", "t", undefined].map((key) =>
          send(key, "stop", { target: { scope: "service" } }),
        ),
      );
      expect(statuses.map(({ status }) => status)).toEqual([401, 401, 401, 401]);
      expect(await searchReason()).toBe("not_published");
    });

    test("知らない操作と、形の違う入力を 400 にすること", async () => {
      const responses = [
        await send("test-grow-key", "constructor", {}),
        await send("test-grow-key", "stop", { target: { scope: "shop" } }),
        ...(await Promise.all(
          ["example", "exa mple.example", "group.example:99999"].map((domain) =>
            send("test-grow-key", "stop", { target: { scope: "domain", domain } }),
          ),
        )),
        await send("test-grow-key", "erase", { shop: "" }),
      ];
      expect(responses.map(({ status }) => status)).toEqual([400, 400, 400, 400, 400, 400]);
    });

    test("ドメインを URL の形で渡しても、ホストだけを止めること", async () => {
      expect(
        await send("test-stop-key", "stop", {
          target: { scope: "domain", domain: "GROUP.example/menu" },
        }),
      ).toMatchObject({ status: 200, body: { affectedShops: ["テスト食堂"] } });
    });

    test("止める鍵では、表を取ることも登録することもできないこと", async () => {
      const responses = [
        await send("test-stop-key", "readSource", sourceInput),
        await send("test-stop-key", "register", registrationInput),
      ];
      expect(responses.map(({ status }) => status)).toEqual([403, 403]);
      expect(fetchSpy).not.toHaveBeenCalled();
    });

    test("増やす鍵でだけ、呼び名を忘れさせられること", async () => {
      expect(await send("test-stop-key", "forgetName", { name: "みほん" })).toMatchObject({
        status: 403,
      });
      expect(await send("test-grow-key", "forgetName", { name: "みほん" })).toEqual({
        status: 200,
        body: { result: "unknown_name" },
      });
    });

    test("増やす鍵で、表を文字にして登録し、検索で返せること", async () => {
      const read = await send("test-grow-key", "readSource", sourceInput);
      const { contentHash } = z.object({ contentHash: z.string() }).parse(read.body);
      expect(
        await send("test-grow-key", "register", { ...registrationInput, contentHash }),
      ).toMatchObject({ status: 200, body: { result: "registered", rejectedRows: [] } });
      expect(await exports.default.search({ shop: "見本食堂", item: "見本カレー" })).toMatchObject({
        answer: "found",
      });
    });

    test("負の値の行があっても、その行だけを落として登録すること", async () => {
      const read = await send("test-grow-key", "readSource", sourceInput);
      const { contentHash } = z.object({ contentHash: z.string() }).parse(read.body);
      const [row] = sampleTable.rows;
      const rows = [...sampleTable.rows, { ...row, name: "小盛に変えたときの増減", kcal: -120 }];
      expect(
        await send("test-grow-key", "register", { ...registrationInput, contentHash, rows }),
      ).toMatchObject({
        status: 200,
        body: { result: "registered", rejectedRows: [{ reason: "negative_value" }] },
      });
    });

    test("「㎎」のような1文字の単位を、英字の単位として登録し、検索で返せること", async () => {
      const [first, ...rest] = sampleTable.rows;
      const [page = { cells: [] }] = sampleTable.pages;
      const cells = [...page.cells, cell("ナトリウム(㎎)", 7, -2), cell("630", 7, 0)];
      serveSites({ [sourceInput.url]: pdf([{ cells }]) });
      const read = await send("test-grow-key", "readSource", sourceInput);
      const { contentHash } = z.object({ contentHash: z.string() }).parse(read.body);
      const others = [{ nutrient: "ナトリウム", amount: 630, unit: "㎎" }];
      expect(
        await send("test-grow-key", "register", {
          ...registrationInput,
          contentHash,
          rows: [{ ...first, others }, ...rest],
        }),
      ).toMatchObject({ status: 200, body: { result: "registered", rejectedRows: [] } });
      expect(await exports.default.search({ shop: "見本食堂", item: first.name })).toMatchObject({
        items: [{ sizes: [{ others: [{ unit: "mg" }] }] }],
      });
    });

    test("公式のドメインの https の URL でなければ、表を取らずに 400 にすること", async () => {
      const responses = await Promise.all(
        ["http://sample.example/", "https://other.example/", "https://192.0.2.1/", "menu"].map(
          (url) => send("test-grow-key", "readSource", { ...sourceInput, url }),
        ),
      );
      expect(responses.map(({ status }) => status)).toEqual([400, 400, 400, 400]);
      expect(fetchSpy).not.toHaveBeenCalled();
    });

    test("だれでもページを作れる所と広すぎるドメインを、公式のドメインとしては 400 にし、止めることはできること", async () => {
      const responses = await Promise.all(
        ["instagram.com", "co.jp"].flatMap((domain) =>
          [sourceInput.domains, []].map((domains) =>
            send("test-grow-key", "readSource", { ...sourceInput, domains: [...domains, domain] }),
          ),
        ),
      );
      expect(responses.map(({ status }) => status)).toEqual([400, 400, 400, 400]);
      expect(fetchSpy).not.toHaveBeenCalled();
      expect(
        await send("test-stop-key", "stop", {
          target: { scope: "domain", domain: "instagram.com" },
        }),
      ).toMatchObject({ status: 200 });
    });

    test("長すぎる文字列と、多すぎる栄養と、知らない単位の登録を 400 にすること", async () => {
      const responses = await Promise.all(
        oversizedRows.map((row) =>
          send("test-grow-key", "register", { ...registrationInput, rows: [row] }),
        ),
      );
      expect(responses.map(({ status }) => status)).toEqual([400, 400, 400, 400, 400, 400]);
      expect(fetchSpy).not.toHaveBeenCalled();
    });

    test("形の違う登録を 400 にすること（行が無い、指紋の形、知らない欄）", async () => {
      const responses = await Promise.all(
        [{ rows: [] }, { contentHash: "abc" }, { confirmedBy: "だれか" }].map((change) =>
          send("test-grow-key", "register", { ...registrationInput, ...change }),
        ),
      );
      expect(responses.map(({ status }) => status)).toEqual([400, 400, 400]);
    });

    test("ほかの経路を 404 にすること", async () => {
      const response = await handleDeveloperRequest(
        new Request("https://developer.example/"),
        configured,
        exports.DeveloperOperations,
      );
      expect(response.status).toBe(404);
    });
  });

  describe("鍵が置かれていないとき", () => {
    beforeEach(() => {
      configured = { stop: undefined, grow: "" };
    });

    test("空の鍵でも、undefined という字の鍵でも入れないこと", async () => {
      const responses = await Promise.all(
        ["", " ", "undefined", undefined].map((key) =>
          send(key, "stop", { target: { scope: "service" } }),
        ),
      );
      expect(responses.map(({ status }) => status)).toEqual([401, 401, 401, 401]);
    });
  });

  const send = async (key: string | undefined, operation: string, input: unknown) => {
    const response = await handleDeveloperRequest(
      new Request("https://developer.example/operations", {
        method: "POST",
        headers: key === undefined ? {} : { Authorization: `Bearer ${key}` },
        body: JSON.stringify({ operation, input }),
      }),
      configured,
      exports.DeveloperOperations,
    );
    return { status: response.status, body: await response.json() };
  };
});

const sampleTable = createSampleTable("all");
const sourceInput = {
  shop: "見本食堂",
  domains: ["sample.example"],
  url: "https://sample.example/menu.pdf",
};
const registrationInput = {
  ...sourceInput,
  calledNames: [],
  contentHash: "0".repeat(64),
  rows: sampleTable.rows,
};

const fiber = { nutrient: "食物繊維", amount: 1, unit: "g" };
const oversizedRows = [
  { section: "見".repeat(201) },
  { name: "見".repeat(201) },
  { size: "見".repeat(201) },
  { others: [{ ...fiber, nutrient: "見".repeat(201) }] },
  { others: Array.from({ length: 51 }, () => fiber) },
  { others: [{ ...fiber, unit: "グラム" }] },
].map((change) => ({ ...sampleTable.rows[0], ...change }));

const searchReason = async (): Promise<string | undefined> => {
  const answer = await exports.default.search({ shop: "テスト食堂", item: "見本丼" });
  return "reason" in answer ? answer.reason : undefined;
};
