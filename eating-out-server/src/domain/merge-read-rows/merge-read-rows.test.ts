import { describe, expect, test } from "vitest";
import type { MenuRow } from "../menu-row";
import { mergeReadRows } from "./index";

describe("読んだページの行のまとめ", () => {
  test("いくつかのページに出る同じ品は、栄養のそろったほうを1つだけ残すこと", () => {
    expect(merge([[{ kcal: 620 }], [{ kcal: 620, protein: 21, fat: 18 }]])).toEqual({
      values: [["見本丼", null, 620, 21]],
      rejected: [],
    });
  });

  test("同じ品と大きさで値が食い違えば、両方を落とし、確かめられなかった品として残すこと", () => {
    expect(
      merge([
        [
          { kcal: 620, size: "並" },
          { kcal: 820, size: "大" },
        ],
        [{ name: "見本 丼", kcal: 630, size: "並" }],
      ]),
    ).toEqual({
      values: [["見本丼", "大", 820, null]],
      rejected: [["見本丼", "並", "conflicting_values"]],
    });
  });

  test("1つの表の中で区分が違う同じ名前の品は、両方残すこと", () => {
    expect(
      merge([
        [
          { section: "単品", kcal: 250 },
          { section: "定食", kcal: 300 },
        ],
      ]).values,
    ).toEqual([
      ["見本丼", null, 250, null],
      ["見本丼", null, 300, null],
    ]);
  });

  test("別のページの持ち帰りの品と値が同じなら、店内の品を残すこと", () => {
    expect(
      mergeReadRows([
        toPage([{ section: "持ち帰り 丼", kcal: 620, protein: 21 }]),
        toPage([{ section: "丼", kcal: 620 }]),
      ]).items.map(({ section }) => section),
    ).toEqual(["丼"]);
  });

  test("別のページで値を確かめられた品は、落とした行に残さないこと", () => {
    expect(
      mergeReadRows([
        { rows: [], rejectedRows: [rejected("見本丼"), rejected("見本うどん")] },
        toPage([{ kcal: 620 }]),
      ]).rejectedRows,
    ).toEqual([rejected("見本うどん")]);
  });

  test("同じページのほかの表で落とした同じ名前の品は、残した品があっても残すこと", () => {
    expect(
      mergeReadRows([
        { ...toPage([{ kcal: 620 }]), rejectedRows: [rejected("見本丼")] },
        toPage([{ kcal: 620 }]),
      ]).rejectedRows,
    ).toEqual([rejected("見本丼")]);
  });

  test("上の行の品を「〃」で指す品は入れないこと", () => {
    expect(merge([[{ kcal: 620 }, { name: "〃 チーズ", kcal: 720 }]])).toEqual({
      values: [["見本丼", null, 620, null]],
      rejected: [],
    });
  });
});

const rejected = (name: string): ReadPage["rejectedRows"][number] => ({
  name,
  size: null,
  reason: "numbers_not_on_line",
});

const toPage = (rows: Partial<MenuRow>[]): ReadPage => ({
  rejectedRows: [],
  rows: rows.map((row) => ({
    section: null,
    name: "見本丼",
    size: null,
    kcal: 0,
    protein: null,
    fat: null,
    carbohydrate: null,
    salt: null,
    others: [],
    ...row,
  })),
});

const merge = (pages: Partial<MenuRow>[][]) => {
  const { items, rejectedRows } = mergeReadRows(pages.map(toPage));
  return {
    values: items.flatMap(({ name, sizes }) =>
      sizes.map(({ size, kcal, protein }) => [name, size, kcal, protein]),
    ),
    rejected: rejectedRows.map(({ name, size, reason }) => [name, size, reason]),
  };
};

type ReadPage = Parameters<typeof mergeReadRows>[0][number];
