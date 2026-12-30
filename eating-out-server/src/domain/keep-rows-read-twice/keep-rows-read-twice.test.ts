import { describe, expect, test } from "vitest";
import { createRow as createMenuRow } from "../check-menu-rows/testing/check-table";
import type { ImageRow } from "../image-row";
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

  test("大きさやかっこの書き方が2回で違っても、同じ品とみること", () => {
    const [inName, inSize] = [
      createRow({ name: "見本丼（小盛り）", kcal: 400 }),
      createRow({ name: "見本丼", size: "小盛り", kcal: 400 }),
    ];
    expect(keep([inName], [inSize])).toEqual(["見本丼（小盛り） 400"]);
    expect(keep([row("見本ビール〈樽生〉", 200)], [row("見本ビール（樽生）", 200)])).toEqual([
      "見本ビール〈樽生〉 200",
    ]);
  });

  test("大きさだけが違う品は、値が同じでも同じ品とみないこと", () => {
    const [small, large] = ["S", "L"].map((size) =>
      createRow({ name: "見本の店の特製うどん", size, kcal: 500 }),
    );
    expect(keepRowsReadTwice([small ?? row("", 0)], [large ?? row("", 0)])).toEqual([]);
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
    const [short, long] = [inSection("丼"), inSection("本日の丼")];
    expect(keepRowsReadTwice([short], [long])[0]?.section).toBe("丼");
    expect(keepRowsReadTwice([long], [short])[0]?.section).toBe("丼");
  });

  test("片方の読みだけが持ち帰りの品としていても、持ち帰りの品とすること", () => {
    const [eatIn, toGo] = [row("見本丼", 620), { ...row("見本丼", 620), isTakeoutOnly: true }];
    expect(
      [
        [eatIn, toGo],
        [toGo, eatIn],
        [toGo, toGo],
        [eatIn, eatIn],
      ].map(([first = eatIn, second = eatIn]) => areTakeoutOnly([first], [second])),
    ).toEqual([[true], [true], [true], [false]]);
  });

  test("店内と持ち帰りで値も名前も同じ品は、どちらも残すこと", () => {
    const both = [row("見本丼", 620), { ...row("見本丼", 620), isTakeoutOnly: true }];
    expect(areTakeoutOnly(both, both.toReversed())).toEqual([false, true]);
  });

  test("区分が2回で違えば、空にすること", () => {
    expect(keepRowsReadTwice([inSection("丼")], [inSection("丼")])[0]?.section).toBe("丼");
    expect(keepRowsReadTwice([inSection("丼")], [inSection("麺")])[0]?.section).toBeNull();
  });
});

const areTakeoutOnly = (first: ImageRow[], second: ImageRow[]): boolean[] =>
  keepRowsReadTwice(first, second).map(({ isTakeoutOnly }) => isTakeoutOnly);

const inSection = (section: string): ImageRow => ({ ...row("見本丼", 620), section });

const createRow = (values: Partial<ImageRow>): ImageRow => ({
  isTakeoutOnly: false,
  ...createMenuRow(values),
});

const row = (name: string, kcal: number): ImageRow => createRow({ name, kcal });

const keep = (first: ImageRow[], second: ImageRow[]): string[] =>
  keepRowsReadTwice(first, second).map(({ name, kcal }) => `${name} ${kcal}`);
