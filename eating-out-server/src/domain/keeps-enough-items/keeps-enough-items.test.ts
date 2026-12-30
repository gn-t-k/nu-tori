import { describe, expect, test } from "vitest";
import { groupIntoItems } from "../check-menu-rows";
import { createRow } from "../check-menu-rows/testing/check-table";
import type { MenuItem } from "../menu";
import { keepsEnoughItems } from "./index";

describe("今の表を、新しい表で置き換えてよいか", () => {
  test("品の数が今の8割より少なければ、置き換えないこと", () => {
    const current = list(10, 0);
    expect(keepsEnoughItems({ current, next: list(8, 0) })).toBe(true);
    expect(keepsEnoughItems({ current, next: list(7, 0) })).toBe(false);
  });

  test("今の品の半分より多くが無くなる、別の国や別の店の表では、置き換えないこと", () => {
    const current = list(10, 0);
    expect(keepsEnoughItems({ current, next: list(10, 5) })).toBe(true);
    expect(keepsEnoughItems({ current, next: list(10, 6) })).toBe(false);
  });

  test("大きさを品名に入れるか、大きさの欄に入れるかが変わっただけなら、置き換えること", () => {
    const inColumn = listWithSizes(5, 0, (name) => name);
    for (const writeName of writingsOfSize) {
      const inName = listWithSizes(5, 0, writeName);
      expect(keepsEnoughItems({ current: inName, next: inColumn })).toBe(true);
      expect(keepsEnoughItems({ current: inColumn, next: inName })).toBe(true);
    }
  });

  test("大きさを品名に入れていても、品が減るか、別の品に変わっていれば、置き換えないこと", () => {
    for (const writeName of writingsOfSize) {
      const current = listWithSizes(10, 0, writeName);
      expect(keepsEnoughItems({ current, next: listWithSizes(8, 0, writeName) })).toBe(true);
      expect(keepsEnoughItems({ current, next: listWithSizes(7, 0, writeName) })).toBe(false);
      expect(keepsEnoughItems({ current, next: listWithSizes(10, 6, writeName) })).toBe(false);
    }
  });

  test("括弧や大きさの語だけの品名は、そのまま比べること", () => {
    const [current, next] = [
      ["【朝】", "ミニ"],
      ["【昼】", "ハーフ"],
    ].map((names) => groupIntoItems(names.map((name) => createRow({ name }))));
    expect(keepsEnoughItems({ current: current ?? [], next: next ?? [] })).toBe(false);
  });
});

const sizes = ["並盛", "大盛り"];

const writingsOfSize: ((name: string, size: string) => string)[] = [
  (name, size) => `${name} ${size}`,
  (name, size) => `${name}（${size}）`,
  (name, size) => `【人気】${name}${size === "並盛" ? "並" : "大"} 冷`,
  (name, size) => `${name} ${size === "並盛" ? "110g" : "145g"}`,
];

const listWithSizes = (
  count: number,
  first: number,
  writeName: (name: string, size: string) => string,
): MenuItem[] =>
  groupIntoItems(
    Array.from({ length: count }, (_, index) => `見本${first + index}番`).flatMap((name) =>
      sizes.map((size) => createRow({ name: writeName(name, size), size })),
    ),
  );

const list = (count: number, first: number): MenuItem[] =>
  groupIntoItems(
    Array.from({ length: count }, (_, index) => createRow({ name: `見本${first + index}番` })),
  );
