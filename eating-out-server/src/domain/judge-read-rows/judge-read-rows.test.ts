import { describe, expect, test } from "vitest";
import { createRow, readHtml, table } from "../check-menu-rows/testing/check-table";
import type { MenuRow } from "../menu-row";
import { toSourceLines } from "../to-source-lines";
import { judgeReadRows } from "./index";

describe("AI が書き出した行の、ページごとの判定", () => {
  test("表の検査に受かれば、その行だけを残し、書き直させないこと", () => {
    expect(judge(menuTable, [row("A", 610), row("B", 620), row("C", 630), row("D", 641)])).toEqual({
      kept: ["A 610", "B 620", "C 630"],
      reasons: ["numbers_not_on_line"],
      missingLines: [],
      isRefused: false,
      canBeRewritten: false,
    });
  });

  test("1品のページは、ほかの品のおすすめがあっても、栄養の名前との組で確かめること", () => {
    expect(
      judge(itemPage, [createRow({ name: "見本丼", kcal: 620, protein: 21.4 })]),
    ).toMatchObject({ kept: ["見本丼 620"], isRefused: false, canBeRewritten: false });
    expect(judge(itemPage, [createRow({ name: "見本丼", kcal: 21.4 })])).toMatchObject({
      kept: [],
      reasons: ["energy_not_labeled"],
      isRefused: true,
      canBeRewritten: true,
    });
  });

  test("区分の誤りだけで断られる表は、区分を空にして受けること", () => {
    const rows = ["A", "B", "C", "D"].map((name, index) => ({
      ...row(name, 610 + index * 10),
      section: "無い区分",
    }));
    expect(judge(menuTable, rows)).toMatchObject({
      kept: ["A 610", "B 620", "C 630", "D 640"],
      isRefused: false,
    });
  });

  test("表に無い区分が付いた行も、書き漏らしの多い表も、区分だけを空にして漏れた行を書き直させること", () => {
    const rows = [row("A", 610), row("B", 620)].map((read) => ({ ...read, section: "無い区分" }));
    expect(judge(menuTable, rows)).toMatchObject({
      kept: ["A 610", "B 620"],
      reasons: [],
      missingLines: [expect.stringContaining("品C"), expect.stringContaining("品D")],
      canBeRewritten: true,
    });
    const [first = row("A", 610), ...rest] = ["A", "B", "C", "D"].map((name, index) =>
      row(name, 610 + index * 10),
    );
    expect(judge(menuTable, [{ ...first, section: "無い区分" }, ...rest]).kept).toHaveLength(4);
  });

  test("書き漏らした行は、10行を超えても全部を渡すこと", () => {
    const names = Array.from({ length: 30 }, (_, index) => `見本${index + 1}番の品`);
    const html = table(
      ["品名", "エネルギー(kcal)"],
      ...names.map((name, index) => [name, String(500 + index)]),
    );
    const rows = names.slice(0, 2).map((name, index) => createRow({ name, kcal: 500 + index }));
    expect(judge(html, rows).missingLines).toHaveLength(28);
  });

  test("1品のページは、書かれていない区分を空にし、kcal がほかの栄養と合わない行を落とすこと", () => {
    const page =
      "<p>丼もの</p><h1>見本丼</h1><p>620kcal</p><p>たんぱく質 20g 脂質 20g 炭水化物 90g</p>";
    const dish = createRow({ name: "見本丼", kcal: 620, protein: 20, fat: 20, carbohydrate: 90 });
    expect(
      ["丼もの", "無い区分"].map((section) => judgeSections(page, { ...dish, section })),
    ).toEqual([["丼もの"], [null]]);
    expect(judge(page.replaceAll("620", "920"), [{ ...dish, kcal: 920 }])).toMatchObject({
      kept: [],
      reasons: ["energy_mismatch"],
      canBeRewritten: true,
    });
  });

  test("書き漏らしの多い表は、漏れた行を添えて書き直させること", () => {
    expect(judge(menuTable, [row("A", 610), row("B", 620)])).toMatchObject({
      kept: ["A 610", "B 620"],
      missingLines: [expect.stringContaining("品C"), expect.stringContaining("品D")],
      isRefused: true,
      canBeRewritten: true,
    });
  });

  test("大きさ無しで kcal の片方だけを書いた行は、受かる表でも残さず、書き直させること", () => {
    const dishes = ["A", "B", "C", "D"].map((name, index) => row(name, 610 + index * 10));
    expect(judge(tableWithTwoEnergies, dishes)).toEqual({
      kept: ["A 610", "B 620", "C 630"],
      reasons: ["size_omitted"],
      missingLines: [expect.stringContaining("540")],
      isRefused: false,
      canBeRewritten: true,
    });
  });

  test("大きさ無しで片方だけを書いた行が多くても、書き直させ、ほかの行は残すこと", () => {
    const names = ["A", "B", "C", "D"];
    const html = table(
      ["品名", "温(kcal)", "冷(kcal)"],
      ["品A", "610", ""],
      ...names.slice(1).map((name, index) => [`品${name}`, `${620 + index}`, `${520 + index}`]),
    );
    const dishes = [row("A", 610), row("B", 620), row("C", 621), row("D", 622)];
    expect(judge(html, dishes)).toMatchObject({
      kept: ["A 610"],
      reasons: ["size_omitted", "size_omitted", "size_omitted"],
      missingLines: { length: 3 },
      isRefused: false,
      canBeRewritten: true,
    });
  });

  test("1品のページでも、大きさ無しで kcal の片方だけを書いた行を残さないこと", () => {
    const html = table(["品名", "温(kcal)", "冷(kcal)"], ["見本丼", "640kcal", "540kcal"]);
    for (const notice of ["", "<p>2024年4月1日 お知らせ</p>"]) {
      expect(judge(notice + html, [createRow({ name: "見本丼", kcal: 640 })])).toMatchObject({
        kept: [],
        reasons: ["size_omitted"],
        canBeRewritten: true,
      });
    }
  });

  test("1品ごとのページは、関係の無い古い日付があっても断らないこと", () => {
    const notice = "<p>2024年4月1日 お知らせ</p>";
    expect(
      judge(notice + itemPage, [createRow({ name: "見本丼", kcal: 620, protein: 21.4 })]),
    ).toMatchObject({ kept: ["見本丼 620"], isRefused: false });
    expect(
      judge(
        `${notice}<h2>見本丼</h2><p>エネルギー</p><p>620kcal</p><h2>見本汁</h2><p>エネルギー</p><p>90kcal</p>`,
        [createRow({ name: "見本丼", kcal: 620 }), createRow({ name: "見本汁", kcal: 90 })],
      ),
    ).toMatchObject({ kept: ["見本丼 620", "見本汁 90"], isRefused: false });
  });

  test("古い表は、表に無い値の行が少し混ざっても、1品ごとのページとみないこと", () => {
    const rows = [row("A", 610), row("B", 620), row("C", 630), row("D", 641)];
    expect(judge(`<p>2024年4月1日現在</p>${menuTable}`, rows)).toMatchObject(refused);
  });

  test("古い表と、kcal がほかの栄養と合わない表は、書き直させずに断ること", () => {
    const rows = [row("A", 610), row("B", 620), row("C", 630), row("D", 640)];
    expect(judge(`<p>2024年4月1日現在</p>${menuTable}`, rows)).toMatchObject(refused);
    expect(
      judge(
        table(
          ["品名", "kcal", "たんぱく質", "脂質", "炭水化物"],
          ["品A", "610", "1", "2", "3"],
          ["品B", "620", "1", "2", "3"],
        ),
        [
          { ...row("A", 610), protein: 1, fat: 2, carbohydrate: 3 },
          { ...row("B", 620), protein: 1, fat: 2, carbohydrate: 3 },
        ],
      ),
    ).toMatchObject(refused);
  });
});

const refused = { kept: [], isRefused: true, canBeRewritten: false };

const menuTable = table(
  ["品名", "エネルギー(kcal)"],
  ["品A", "610"],
  ["品B", "620"],
  ["品C", "630"],
  ["品D", "640"],
);

const tableWithTwoEnergies = table(
  ["品名", "温(kcal)", "冷(kcal)"],
  ["品A", "610", ""],
  ["品B", "620", ""],
  ["品C", "630", ""],
  ["品D", "640", "540"],
);

const itemPage =
  "<h1>見本丼</h1><p>エネルギー</p><p>620kcal</p><p>たんぱく質</p><p>21.4g</p><h2>おすすめ</h2><p>見本うどん 500kcal</p><p>見本そば 510kcal</p><p>見本カレー 520kcal</p>";

const row = (name: string, kcal: number): MenuRow => createRow({ name: `品${name}`, kcal });

const judgeSections = (html: string, dish: MenuRow): (string | null)[] =>
  judgeReadRows(
    [dish],
    { title: "見本食堂", lines: toSourceLines(readHtml(html)) },
    new Date("2026-12-28T00:00:00Z"),
  ).rows.map(({ section }) => section);

const judge = (html: string, [first = row("A", 0), ...rest]: MenuRow[]) => {
  const { rows, rejectedRows, ...judgement } = judgeReadRows(
    [first, ...rest],
    { title: "見本食堂", lines: toSourceLines(readHtml(html)) },
    new Date("2026-12-28T00:00:00Z"),
  );
  return {
    kept: rows.map(({ name, kcal }) => `${name.replace(/^品/u, "")} ${kcal}`),
    reasons: rejectedRows.map(({ reason }) => reason),
    ...judgement,
  };
};
