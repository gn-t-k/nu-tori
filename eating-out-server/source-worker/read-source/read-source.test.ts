import { R } from "@praha/byethrow";
import { describe, expect, test } from "vitest";
import { createSampleTable } from "../../src/domain/check-menu-rows/testing/create-sample-table";
import { parseDomain } from "../../src/domain/parse-domain";
import { parseOfficialUrl } from "../../src/domain/parse-official-url";
import { html, pdf, serveSites, type Site } from "../../src/testing/serve-sites";
import { readSource } from "./index";

describe("店の表を文字にすること", () => {
  test("PDF の文字を、行と列の分かる形にすること", async () => {
    const reading = await readMenu(pdf(createSampleTable("all").pages));
    expect(reading).toMatchObject({ contentHash: expect.stringMatching(/^[\da-f]{64}$/u) });
    expect(reading).toMatchObject({
      text: expect.stringContaining(
        "品名   大きさ   熱量(kcal)   たんぱく質   脂質   炭水化物   食塩相当量",
      ),
    });
    expect(reading).toMatchObject({ text: expect.stringMatching(/^並盛 {3}\d+ {3}12\.5/mu) });
  });

  test("PDF と HTML のどちらでも、日付だけが違う表の指紋は同じで、値が違えば変わること", async () => {
    const [table] = createSampleTable("all").pages;
    const dated = (date: string) =>
      pdf([
        { cells: [...(table?.cells ?? []), { text: date, x: 0, y: 20, width: 80, height: 8 }] },
      ]);
    const readings = [
      await readMenu(dated("2026年12月1日")),
      await readMenu(dated("2026年12月22日")),
      await readMenu(page(650, "2026/12/01")),
      await readMenu(page(650, "2026/12/22")),
      await readMenu(page(651, "2026/12/22")),
    ];
    const [firstPdf, secondPdf, first, second, changed] = readings.map((reading) =>
      "contentHash" in reading ? reading.contentHash : undefined,
    );
    expect([firstPdf === secondPdf, first === second, first === changed]).toEqual([
      true,
      true,
      false,
    ]);
  });

  test("Content-Type が大文字で書かれていても、HTML として読むこと", async () => {
    expect(await readMenu(htmlWithUppercaseType)).toMatchObject({
      text: expect.stringContaining("見本の案内"),
    });
  });

  test("置き換えの文字が1%を超えたら unreadable にし、1%までは読むこと", async () => {
    const [accepted, refused] = [
      await readMenu(html(`<p>${"見".repeat(297)}${"\uFFFD".repeat(3)}</p>`)),
      await readMenu(html(`<p>${"見".repeat(296)}${"\uFFFD".repeat(4)}</p>`)),
    ];
    expect(accepted).toMatchObject({ text: expect.stringContaining("見") });
    expect(refused).toEqual({ reason: "unreadable" });
  });

  test("読めないものを unreadable にすること（画像、壊れた PDF、文字の無い PDF、文字がほとんど無いページ）", async () => {
    const readings = [
      await readMenu(image),
      await readMenu(() => new Response("%PDF-1.7 壊れている")),
      await readMenu(pdf([{ cells: [] }])),
      await readMenu(html("<div id=app></div><noscript>動かしてください</noscript>")),
    ];
    expect(readings).toEqual(readings.map(() => ({ reason: "unreadable" })));
  });
});

const page = (kcal: number, date: string) =>
  html(`<p>${date} 現在</p>${"<p>見本の案内の文</p>".repeat(8)}<p>見本丼 ${kcal}</p>`);

const htmlWithUppercaseType = () =>
  new Response("<p>見本の案内の文</p>".repeat(8), {
    headers: { "Content-Type": "Text/HTML; Charset=UTF-8" },
  });

const image = () => new Response("画像".repeat(100), { headers: { "Content-Type": "image/png" } });

const readMenu = async (respond: Site[string]) => {
  const spy = serveSites({ "https://group.example/menu": respond });
  const domain = parseDomain("group.example");
  const url = domain && parseOfficialUrl("https://group.example/menu", { domains: [domain] });
  if (domain === undefined || url === undefined) throw new Error("公式の URL でない");
  const reading = await readSource({ url, domains: [domain], stoppedDomains: [] });
  spy.mockRestore();
  return R.isSuccess(reading) ? reading.value : reading.error;
};
