import { describe, expect, test } from "vitest";
import { remembersAmount } from "./remembers-amount";

describe("覚えていることから、主食の量が分かるか", () => {
  test("その盛り方の量を覚えていれば、分かること", () => {
    expect(remembersAmount("丼やカレーのご飯は 300 g", "rice_on_plate")).toBe(true);
  });

  test("ほかの盛り方の量だけを覚えていれば、分からないこと", () => {
    expect(remembersAmount("茶碗のご飯は 150 g", "rice_on_plate")).toBe(false);
    expect(remembersAmount("焼きそばの麺は 150 g", "soba")).toBe(false);
  });

  test("盛り方を言わない主食の量を覚えていれば、分かること", () => {
    expect(remembersAmount("ご飯はいつも150g", "rice_in_bowl")).toBe(true);
  });

  test("量のない好みだけなら、分からないこと", () => {
    expect(remembersAmount("ご飯は玄米が好き", "rice_in_bowl")).toBe(false);
  });
});
