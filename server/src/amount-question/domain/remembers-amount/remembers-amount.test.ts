import { describe, expect, test } from "vitest";
import { remembersAmount } from "./remembers-amount";

describe("覚えていることから、主食の量が分かるか", () => {
  test("その盛り方の量を覚えていれば、分かること", () => {
    expect(remembersAmount("丼やカレーのご飯は 300 g", "rice_on_plate")).toBe(true);
  });

  test("ほかの盛り方の量だけを覚えていれば、分からないこと", () => {
    expect(remembersAmount("茶碗のご飯は 150 g", "rice_on_plate")).toBe(false);
    expect(remembersAmount("焼きそばの麺は 150 g", "boiled_soba")).toBe(false);
  });

  test("盛り方を言わない主食の量を覚えていれば、分かること", () => {
    expect(remembersAmount("ご飯はいつも150g", "rice_in_bowl")).toBe(true);
  });

  test("ご飯をほかの呼び名で書いていても、分かること", () => {
    expect(remembersAmount("ごはんはいつも200g", "rice_on_plate")).toBe(true);
    expect(remembersAmount("白米は1食200g", "rice_on_plate")).toBe(true);
  });

  test("食事の時間を指す「昼ご飯」だけなら、分からないこと", () => {
    expect(remembersAmount("昼ご飯は軽めにしたい", "rice_in_bowl")).toBe(false);
    expect(remembersAmount("晩ごはんのあとにビールを1杯飲む", "rice_in_bowl")).toBe(false);
  });

  test("量のない好みだけなら、分からないこと", () => {
    expect(remembersAmount("ご飯は玄米が好き", "rice_in_bowl")).toBe(false);
  });
});
