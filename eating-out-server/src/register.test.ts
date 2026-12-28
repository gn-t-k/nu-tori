import { env, reset, runInDurableObject } from "cloudflare:test";
import { exports } from "cloudflare:workers";
import { beforeEach, describe, expect, test, vi } from "vitest";
import {
  createSampleTable,
  type SampleTable,
} from "./domain/check-menu-rows/testing/create-sample-table";
import type { MenuRow, NonEmpty } from "./domain/menu-row";
import { type Domain, parseDomain } from "./domain/parse-domain";
import { parseOfficialUrl } from "./domain/parse-official-url";
import type {
  ReadSourceAnswer,
  RegisterAnswer,
  Registration,
  SourceRequest,
} from "./domain/registration";
import type { StopTarget } from "./domain/stop-target";
import { getCatalogDurableObject } from "./durable-object/get-catalog-durable-object";
import { countRows } from "./testing/count-rows";
import { seedShop } from "./testing/seed-shop";
import {
  html,
  listRequestedUrls,
  nestedTooDeep,
  pdf,
  redirect,
  serveSites,
  type Site,
  status,
} from "./testing/serve-sites";

describe("店の表の登録", () => {
  let table: SampleTable;
  let emptyRows: Record<string, number>;
  beforeEach(async () => {
    await reset();
    vi.useFakeTimers({ toFake: ["Date"], now: new Date("2026-12-10T00:00:00Z") });
    table = createSampleTable("all");
    emptyRows = await countRows();
    return () => vi.useRealTimers();
  });

  describe("公式のサイトに表があるとき", () => {
    let registration: Registration;
    beforeEach(async () => {
      serveSites({ [menuUrl]: pdf(table.pages) });
      registration = await prepareRegistration(table.rows);
    });

    test("表を文字にするだけでは、何も保存しないこと", async () => {
      expect(await countRows()).toEqual(emptyRows);
    });

    test("登録すると、検索でその値と出どころが返ること", async () => {
      expect(await exports.DeveloperOperations.register(registration)).toEqual({
        result: "registered",
        menu: "added",
        savedSizeCount: table.rows.length,
        rejectedRows: [],
        unreadRows: { count: 0, examples: [] },
        tableDate: null,
        hasNotePer100: false,
      });
      expect(await search("見本丼")).toMatchObject({
        answer: "found",
        match: "exact",
        items: [
          { name: "見本丼", sizes: [{ kcal: 375, protein: 11.2, fat: 9.4, carbohydrate: 61.5 }] },
        ],
        source: { shop: "見本食堂", url: menuUrl, checkedAt: "2026-12-10T00:00:00.000Z" },
      });
    });

    test("呼び名を、開発者が確かめたものとして覚えること", async () => {
      await exports.DeveloperOperations.register(registration);
      expect(await exports.default.search({ shop: "みほん", item: "見本丼" })).toMatchObject({
        source: { shop: "見本食堂" },
      });
    });

    test("2回登録しても表は増えず、確かめた記録だけが増えること", async () => {
      await exports.DeveloperOperations.register(registration);
      const first = await countRows();
      vi.setSystemTime(new Date("2026-12-12T00:00:00Z"));
      expect(await exports.DeveloperOperations.register(registration)).toMatchObject({
        result: "registered",
        menu: "unchanged",
      });
      expect(await countRows()).toEqual({ ...first, checks: 2, check_confirmations: 2 });
      expect(await search("見本丼")).toMatchObject({
        source: { checkedAt: "2026-12-12T00:00:00.000Z" },
      });
    });

    test("同じ表でも、書き出しを直して登録し直せば、直した値に替わること", async () => {
      const [first, ...rest] = table.rows;
      const rows: NonEmpty<MenuRow> = [{ ...first, protein: 99.9 }, ...rest];
      await exports.DeveloperOperations.register({ ...registration, rows });
      expect(await exports.DeveloperOperations.register(registration)).toMatchObject({
        menu: "added",
      });
      expect(await search("見本丼")).toMatchObject({ items: [{ sizes: [{ protein: 11.2 }] }] });
    });

    test("指紋が違えば、何も保存しないこと", async () => {
      expect(
        await exports.DeveloperOperations.register({
          ...registration,
          contentHash: "0".repeat(64),
        }),
      ).toEqual({ result: "refused", failure: { reason: "content_changed" } });
      expect(await countRows()).toEqual(emptyRows);
    });

    test("表に無い値の行だけを落とし、その品を聞くと value_rejected を返すこと", async () => {
      const [first, ...rest] = table.rows;
      const rows: NonEmpty<MenuRow> = [{ ...first, protein: 99.9 }, ...rest];
      expect(await exports.DeveloperOperations.register({ ...registration, rows })).toEqual({
        result: "registered",
        menu: "added",
        savedSizeCount: table.rows.length - 1,
        rejectedRows: [{ name: "見本丼", size: null, reason: "numbers_not_on_line" }],
        unreadRows: { count: 1, examples: ["見本丼 375 11.2 9.4 61.5 1.6"] },
        tableDate: null,
        hasNotePer100: false,
      });
      expect(await search("見本丼")).toMatchObject({ reason: "value_rejected" });
      expect(await search("見本カレー")).toMatchObject({ answer: "found" });
    });

    test("使う側に渡せない品名の行は、答えで返すだけで保存せず、登録し直しても表が増えないこと", async () => {
      const [first, ...rest] = table.rows;
      const rows: NonEmpty<MenuRow> = [{ ...first, name: "見本丼 https://evil.example/" }, ...rest];
      const answer = await exports.DeveloperOperations.register({ ...registration, rows });
      expect(answer).toMatchObject({ menu: "added", rejectedRows: [{ reason: "unsafe_text" }] });
      expect(await countRows()).toMatchObject({ menu_rejected_sizes: 0 });
      expect(await exports.DeveloperOperations.register({ ...registration, rows })).toMatchObject({
        menu: "unchanged",
      });
    });

    test("3割を超えて落ちたら、表は入れず、受け入れなかった中身を記録すること", async () => {
      const [first, ...rest] = table.rows;
      const rows: NonEmpty<MenuRow> = [
        first,
        ...rest.map((row, index) => (index % 2 === 0 ? { ...row, kcal: 1 } : row)),
      ];
      expect(await exports.DeveloperOperations.register({ ...registration, rows })).toMatchObject({
        result: "table_rejected",
        rejection: { reason: "too_many_rejected_rows", rowCount: rows.length },
      });
      expect(await countRows()).toEqual({
        ...emptyRows,
        shops: 1,
        shop_domains: 1,
        shop_names: 1,
        checks: 1,
        check_failures: 1,
        check_rejected_contents: 1,
      });
      expect(await search("見本丼")).toMatchObject({ reason: "value_rejected" });
    });

    test("ほかの店の呼び名や正式な名前を呼び名にすると、何も保存しないこと", async () => {
      await seedShop({ name: "別の食堂", domains: ["other.example"], calledNames: ["べつ"] });
      const before = await countRows();
      expect(
        await exports.DeveloperOperations.register({
          ...registration,
          calledNames: ["みほん", "ベツ", "べつ", "別の 食堂"],
        }),
      ).toEqual({
        result: "refused",
        failure: { reason: "name_of_another_shop", names: ["べつ", "別の 食堂"] },
      });
      expect(await countRows()).toEqual(before);
    });

    test("保存の途中で失敗したら、何も残らず、直ったあとに登録できること", async () => {
      await execSql(
        "CREATE TRIGGER fail_confirmation BEFORE INSERT ON check_confirmations BEGIN SELECT RAISE(ABORT, 'わざと失敗させる'); END",
      );
      const outcome = await exports.DeveloperOperations.register(registration).then(
        () => "登録した",
        () => "失敗した",
      );
      expect(outcome).toBe("失敗した");
      expect(await countRows()).toEqual(emptyRows);
      await execSql("DROP TRIGGER fail_confirmation");
      expect(await exports.DeveloperOperations.register(registration)).toMatchObject({
        menu: "added",
      });
    });
  });

  describe("10品の表を登録してあるとき", () => {
    beforeEach(async () => {
      await registerItems(10);
    });

    test("同じ URL の表の品が2割ちょうど減っても、そのまま登録すること", async () => {
      expect(await registerItems(8)).toMatchObject({ result: "registered", menu: "added" });
    });

    test("品が2割を超えて減ったら、何も保存せずに前と次の表を返し、確かめたと書けば登録すること", async () => {
      const before = await countRows();
      expect(await registerItems(7)).toEqual({
        result: "refused",
        failure: {
          reason: "unconfirmed_replacement",
          current: { itemCount: 10, url: menuUrl },
          next: { itemCount: 7, url: menuUrl },
        },
      });
      expect(await countRows()).toEqual(before);
      expect(await registerItems(7, { isReplacement: true })).toMatchObject({ menu: "added" });
    });

    test("URL が違えば、品が減らなくても断り、確かめたと書けば登録すること", async () => {
      const before = await countRows();
      expect(await registerItems(10, { from: otherMenuRequest })).toMatchObject({
        failure: {
          reason: "unconfirmed_replacement",
          current: { url: menuUrl },
          next: { itemCount: 10, url: otherMenuRequest.url },
        },
      });
      expect(await countRows()).toEqual(before);
      expect(
        await registerItems(10, { from: otherMenuRequest, isReplacement: true }),
      ).toMatchObject({ result: "registered" });
    });

    test("今の表の URL を robots.txt が断ったら、表を文字にするだけでも記録し、値を返さないこと", async () => {
      serveSites({ [robotsUrl]: disallowMenu });
      expect(await exports.DeveloperOperations.readSource(request)).toEqual(disallowed);
      expect(await search("見本の品1")).toMatchObject({ reason: "stopped" });
    });

    test("登録し直そうとして robots.txt に断られても、記録し、値を返さないこと", async () => {
      serveSites({ [robotsUrl]: disallowMenu });
      expect(await exports.DeveloperOperations.register(createRegistration(table.rows))).toEqual(
        disallowed,
      );
      expect(await search("見本の品1")).toMatchObject({ reason: "stopped" });
    });

    test("今の表と違う URL を robots.txt が断っても、今の表の値を返し続けること", async () => {
      serveSites({ [robotsUrl]: () => new Response("User-agent: *\nDisallow: /other") });
      expect(await exports.DeveloperOperations.readSource(otherMenuRequest)).toEqual(disallowed);
      expect(await search("見本の品1")).toMatchObject({ answer: "found" });
    });
  });

  describe("公式のドメインの外へ転送されるとき", () => {
    test("転送先に取りに行かず、保存もしないこと", async () => {
      const spy = serveSites({
        [menuUrl]: redirect("https://elsewhere.example/menu.pdf"),
        "https://elsewhere.example/menu.pdf": pdf(table.pages),
      });
      expect(await exports.DeveloperOperations.readSource(request)).toEqual(redirectedOutside);
      expect(await exports.DeveloperOperations.register(createRegistration(table.rows))).toEqual(
        redirectedOutside,
      );
      expect(listRequestedUrls(spy)).not.toContainEqual(expect.stringContaining("elsewhere"));
      expect(await countRows()).toEqual(emptyRows);
    });
  });

  describe("公式の別のドメインへ転送されるとき", () => {
    test("行き着いたドメインも店のドメインとして覚え、そこを止めれば店も止まること", async () => {
      serveSites({
        [menuUrl]: redirect("https://cdn.files.example/menu.pdf"),
        "https://cdn.files.example/menu.pdf": pdf(table.pages),
      });
      await exports.DeveloperOperations.register(
        await prepareRegistration(table.rows, requestWithFilesDomain),
      );
      expect(await search("見本丼")).toMatchObject({ answer: "found" });
      await exports.DeveloperOperations.stop(
        { scope: "domain", domain: "cdn.files.example" },
        "operator",
      );
      expect(await search("見本丼")).toMatchObject({ reason: "stopped" });
    });
  });

  describe("robots.txt が断っているとき", () => {
    test("表を取りに行かないこと", async () => {
      const spy = serveSites({
        [robotsUrl]: disallowMenu,
        [menuUrl]: pdf(table.pages),
      });
      expect(await exports.DeveloperOperations.readSource(request)).toEqual(disallowed);
      expect(listRequestedUrls(spy)).toEqual([robotsUrl]);
      expect(await countRows()).toEqual(emptyRows);
    });
  });

  describe("サイトが失敗を返すとき", () => {
    test("返された番号を伝え、何も保存しないこと", async () => {
      serveSites({ [menuUrl]: status(503) });
      expect(await exports.DeveloperOperations.register(createRegistration(table.rows))).toEqual({
        result: "refused",
        failure: { reason: "source_error", cause: { type: "status", status: 503 } },
      });
      expect(await countRows()).toEqual(emptyRows);
    });
  });

  describe("サイトを取って読む Worker が、深すぎる入れ子のページで落ちるとき", () => {
    beforeEach(() => {
      vi.spyOn(console, "error").mockReturnValue();
      serveSites({ [menuUrl]: nestedTooDeep });
    });

    test("取れなかったと伝え、何も保存しないこと", async () => {
      expect([
        await exports.DeveloperOperations.readSource(request),
        await exports.DeveloperOperations.register(createRegistration(table.rows)),
      ]).toEqual([crashed, crashed]);
      expect(await countRows()).toEqual(emptyRows);
    });
  });

  describe("止めてあるとき", () => {
    test("未登録の店の名前・ドメイン・全体のどれで止めても、取りに行かず保存もしないこと", async () => {
      const spy = serveSites({ [menuUrl]: pdf(table.pages) });
      const answers = [
        await tryWhileStopped({ scope: "shop", shop: "見本 食堂" }),
        await tryWhileStopped({ scope: "domain", domain: "sample.example" }),
        await tryWhileStopped({ scope: "domain", domain: "www.sample.example" }),
        await tryWhileStopped({ scope: "service" }),
      ];
      expect(answers.flat()).toEqual(answers.flat().map(() => stopped));
      expect(listRequestedUrls(spy)).toEqual([]);
      expect(await countRows()).toEqual(emptyRows);
    });

    test("登録済みの店の別のドメインが止まっていれば、書かれていなくても取りに行かないこと", async () => {
      const spy = serveSites({ [menuUrl]: pdf(table.pages) });
      await seedShop({ name: "見本食堂", domains: ["older.example"] });
      expect(await tryWhileStopped({ scope: "domain", domain: "older.example" })).toEqual([
        stopped,
        stopped,
      ]);
      expect(listRequestedUrls(spy)).toEqual([]);
    });
  });

  describe("正式な名前と呼び名のある店を、片方の名前で止めてあるとき", () => {
    let requestByCalledName: SourceRequest;
    let spy: ReturnType<typeof serveSites>;
    beforeEach(async () => {
      spy = serveSites({ [menuUrl]: pdf(table.pages) });
      requestByCalledName = { ...request, shop: "みほん" };
      await seedShop({ name: "見本食堂", calledNames: ["みほん"] });
    });

    test("正式な名前で止めたら、呼び名を書いても取りに行かないこと", async () => {
      await exports.DeveloperOperations.stop({ scope: "shop", shop: "見本食堂" }, "requested");
      expect(await exports.DeveloperOperations.readSource(requestByCalledName)).toEqual(stopped);
      expect(listRequestedUrls(spy)).toEqual([]);
    });

    test("呼び名で止めたら、正式な名前を書いても取りに行かず保存もしないこと", async () => {
      await exports.DeveloperOperations.stop({ scope: "shop", shop: "みほん" }, "requested");
      expect([
        await exports.DeveloperOperations.readSource(request),
        await exports.DeveloperOperations.register({
          ...createRegistration(table.rows),
          calledNames: [],
        }),
      ]).toEqual([stopped, stopped]);
      expect(listRequestedUrls(spy)).toEqual([]);
    });
  });

  describe("まだ登録の無い店を、登録に書いた呼び名で止めてあるとき", () => {
    test("取りに行かず、保存もしないこと", async () => {
      const spy = serveSites({ [menuUrl]: pdf(table.pages) });
      await exports.DeveloperOperations.stop({ scope: "shop", shop: "みほん" }, "requested");
      expect(await exports.DeveloperOperations.register(createRegistration(table.rows))).toEqual(
        stopped,
      );
      expect(listRequestedUrls(spy)).toEqual([]);
      expect(await countRows()).toEqual(emptyRows);
    });
  });

  describe("表を取っているあいだに止めたとき", () => {
    let registration: Registration;
    beforeEach(async () => {
      serveSites({ [menuUrl]: pdf(table.pages) });
      registration = await prepareRegistration(table.rows);
      vi.restoreAllMocks();
    });

    test("店で止めたら、保存しないこと", async () => {
      serveSites(stopWhileServing(table, { scope: "shop", shop: "見本食堂" }));
      expect(await exports.DeveloperOperations.register(registration)).toEqual(stopped);
      expect(await countRows()).toEqual(emptyRows);
    });

    test("ドメインで止めたら、保存しないこと", async () => {
      serveSites(stopWhileServing(table, { scope: "domain", domain: "sample.example" }));
      expect(await exports.DeveloperOperations.register(registration)).toEqual(stopped);
      expect(await countRows()).toEqual(emptyRows);
    });

    test("ドメインを書いた店の、通ったサブドメインのどれを止めても、保存しないこと", async () => {
      const passedHosts = ["www.sample.example", "hop.sample.example", "files.sample.example"];
      const answers: RegisterAnswer[] = [];
      for (const domain of passedHosts) {
        const target: StopTarget = { scope: "domain", domain };
        serveSites({
          [menuUrl]: redirect("https://hop.sample.example/menu"),
          "https://hop.sample.example/menu": redirect("https://files.sample.example/menu.pdf"),
          "https://files.sample.example/menu.pdf": async () => {
            await exports.DeveloperOperations.stop(target, "requested");
            return pdf(table.pages)();
          },
        });
        answers.push(await exports.DeveloperOperations.register(registration));
        await exports.DeveloperOperations.resume(target);
        vi.advanceTimersByTime(1000);
      }
      expect(answers).toEqual(passedHosts.map(() => stopped));
      expect(await countRows()).toEqual(emptyRows);
    });

    test("通っていないサブドメインを止めても、保存すること", async () => {
      serveSites(stopWhileServing(table, { scope: "domain", domain: "other.sample.example" }));
      expect(await exports.DeveloperOperations.register(registration)).toMatchObject({
        menu: "added",
      });
    });

    test("呼び名で止めたら、保存しないこと", async () => {
      serveSites(stopWhileServing(table, { scope: "shop", shop: "みほん" }));
      expect(await exports.DeveloperOperations.register(registration)).toEqual(stopped);
      expect(await countRows()).toEqual(emptyRows);
    });

    test("止めてすぐ再開しても保存せず、そのあとに登録し直せば保存すること", async () => {
      serveSites(stopAndResumeWhileServing(table, { scope: "shop", shop: "見本食堂" }));
      expect(await exports.DeveloperOperations.register(registration)).toEqual(stopped);
      expect(await countRows()).toEqual(emptyRows);
      vi.advanceTimersByTime(1000);
      serveSites({ [menuUrl]: pdf(table.pages) });
      expect(await exports.DeveloperOperations.register(registration)).toMatchObject({
        menu: "added",
      });
    });

    test("値を消したら、消したあとに保存しないこと", async () => {
      serveSites({
        [menuUrl]: async () => {
          await exports.DeveloperOperations.erase("見本食堂");
          return pdf(table.pages)();
        },
      });
      expect(await exports.DeveloperOperations.register(registration)).toEqual(stopped);
      expect(await countRows()).toEqual(emptyRows);
    });
  });
});

const menuUrl = "https://www.sample.example/menu.pdf";
const robotsUrl = "https://www.sample.example/robots.txt";
const disallowMenu = () => new Response("User-agent: *\nDisallow: /menu");
const disallowed = {
  result: "refused",
  failure: { reason: "robots_disallowed", host: "www.sample.example" },
};
const redirectedOutside = {
  result: "refused",
  failure: { reason: "unofficial_redirect", location: "https://elsewhere.example/menu.pdf" },
};
const crashed = {
  result: "refused",
  failure: { reason: "source_error", cause: { type: "source_reader" } },
};
const stopped = { result: "refused", failure: { reason: "stopped" } };

const readDomain = (text: string): Domain => {
  const domain = parseDomain(text);
  if (domain === undefined) throw new Error(`ドメインではない: ${text}`);
  return domain;
};

const createRequest = (sourceUrl: string): SourceRequest => {
  const domains: SourceRequest["domains"] = [readDomain("sample.example")];
  const url = parseOfficialUrl(sourceUrl, { domains });
  if (url === undefined) throw new Error("公式の URL ではない");
  return { shop: "見本食堂", domains, url };
};
const request = createRequest(menuUrl);
const otherMenuRequest = createRequest("https://www.sample.example/other.pdf");

const requestWithFilesDomain: SourceRequest = {
  ...request,
  domains: [...request.domains, readDomain("files.example")],
};

const createRegistration = (rows: NonEmpty<MenuRow>): Registration => ({
  ...request,
  calledNames: ["みほん"],
  isReplacement: false,
  contentHash: "0".repeat(64),
  rows,
});

const prepareRegistration = async (
  rows: NonEmpty<MenuRow>,
  sourceRequest: SourceRequest = request,
): Promise<Registration> => {
  const answer = await exports.DeveloperOperations.readSource(sourceRequest);
  if (answer.result === "refused") throw new Error(`表を取れない: ${answer.failure.reason}`);
  return { ...createRegistration(rows), ...sourceRequest, contentHash: answer.contentHash };
};

const createItem = (number: number): MenuRow => ({
  section: null,
  name: `見本の品${number}`,
  size: null,
  kcal: 500 + number,
  protein: null,
  fat: null,
  carbohydrate: null,
  salt: null,
  others: [],
});

const registerItems = async (
  count: number,
  { from = request, isReplacement = false }: { from?: SourceRequest; isReplacement?: boolean } = {},
): Promise<RegisterAnswer> => {
  const rows: NonEmpty<MenuRow> = [
    createItem(1),
    ...Array.from({ length: count - 1 }, (_, index) => createItem(index + 2)),
  ];
  const lines = rows.map(({ name, kcal }) => `<tr><td>${name}<td>${kcal}</tr>`).join("");
  serveSites({
    [from.url]: html(
      `<p>${"見本の案内".repeat(10)}</p><table><tr><th>品名<th>熱量</tr>${lines}</table>`,
    ),
  });
  const registration = await prepareRegistration(rows, from);
  return exports.DeveloperOperations.register({ ...registration, isReplacement });
};

const stopWhileServing = (table: SampleTable, target: StopTarget): Site => ({
  [menuUrl]: async () => {
    await exports.DeveloperOperations.stop(target, "requested");
    return pdf(table.pages)();
  },
});

const stopAndResumeWhileServing = (table: SampleTable, target: StopTarget): Site => ({
  [menuUrl]: async () => {
    await exports.DeveloperOperations.stop(target, "requested");
    vi.advanceTimersByTime(1000);
    await exports.DeveloperOperations.resume(target);
    return pdf(table.pages)();
  },
});

const tryWhileStopped = async (target: StopTarget): Promise<[ReadSourceAnswer, RegisterAnswer]> => {
  await exports.DeveloperOperations.stop(target, "requested");
  const answers: [ReadSourceAnswer, RegisterAnswer] = [
    await exports.DeveloperOperations.readSource(request),
    await exports.DeveloperOperations.register(createRegistration(createSampleTable("all").rows)),
  ];
  await exports.DeveloperOperations.resume(target);
  return answers;
};

const search = async (item: string) => exports.default.search({ shop: "見本食堂", item });

const execSql = (statement: string): Promise<void> =>
  runInDurableObject(getCatalogDurableObject(env), (_, state) => {
    state.storage.sql.exec(statement);
  });
