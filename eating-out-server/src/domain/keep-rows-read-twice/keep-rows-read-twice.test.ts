import { describe, expect, test } from "vitest";
import { createRow } from "../check-menu-rows/testing/check-table";
import type { MenuRow } from "../menu-row";
import { keepRowsReadTwice } from "./index";

describe("画像を2回読んだ行の照らし合わせ", () => {
  test("2回とも同じ値だった行だけを残すこと", () => {
    expect(keep([row("見本丼", 620), row("見本そば", 450)], [row("見本丼", 620)])).toEqual([
      "見本丼 620",
    ]);
  });

  test("頭の同じ品どうしで値が入れ替わったら、どちらも残さないこと", () => {
    const [short, long] = ["見本の店の特製うどん", "見本の店の特製うどん大海老天のせ"];
    expect(keep([row(short, 500), row(long, 700)], [row(short, 700), row(long, 500)])).toEqual([]);
  });

  test("書き方の揺れた品名は、頭の同じ品が2回とも1つだけのときに限り、同じ品とみること", () => {
    const [name, misread] = ["見本の店の特製うどん", "見本の店の特製ウドソ"];
    const another = row("見本の店の特製そば", 500);
    expect(keep([row(name, 500)], [row(misread, 500)])).toEqual([`${name} 500`]);
    expect(keep([row(name, 500), another], [row(misread, 500), another])).toEqual([
      "見本の店の特製そば 500",
    ]);
  });

  test("kcal がほかの栄養と合わない行は落とし、酒のように kcal の元が別にある品は残すこと", () => {
    const rows = [
      createRow({ name: "見本丼", kcal: 620, protein: 20, fat: 20, carbohydrate: 90 }),
      createRow({ name: "見本そば", kcal: 920, protein: 20, fat: 20, carbohydrate: 90 }),
      createRow({ name: "見本ビール", kcal: 150, protein: 1, fat: 0, carbohydrate: 12 }),
      createRow({ name: "見本ジュース", kcal: 12, protein: 0, fat: 0, carbohydrate: 30 }),
    ];
    expect(keep(rows, rows)).toEqual(["見本丼 620", "見本ビール 150"]);
  });

  test("区分の片方がもう片方を含めば、短いほうを残すこと", () => {
    const [short, long] = [inSection("丼"), inSection("持ち帰り 丼")];
    expect(keepRowsReadTwice([short], [long])[0]?.section).toBe("丼");
    expect(keepRowsReadTwice([long], [short])[0]?.section).toBe("丼");
  });

  test("区分が2回で違えば、空にすること", () => {
    expect(keepRowsReadTwice([inSection("丼")], [inSection("丼")])[0]?.section).toBe("丼");
    expect(keepRowsReadTwice([inSection("丼")], [inSection("麺")])[0]?.section).toBeNull();
  });
});

const inSection = (section: string): MenuRow => ({ ...row("見本丼", 620), section });

const row = (name: string, kcal: number): MenuRow => createRow({ name, kcal });

const keep = (first: MenuRow[], second: MenuRow[]): string[] =>
  keepRowsReadTwice(first, second).map(({ name, kcal }) => `${name} ${kcal}`);
