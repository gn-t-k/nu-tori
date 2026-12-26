import { describe, expect, test } from "vitest";
import { canShowMealFeedback } from "./can-show-meal-feedback";

describe("食後のフィードバックを出せるアプリの版", () => {
  test("食後のフィードバックを出す版とその後の版を、数で比べて選ぶこと", () => {
    expect(["1.4.0", "1.4", "1.4.1", "1.10.0", "2.0.0"].filter(canShowMealFeedback)).toEqual([
      "1.4.0",
      "1.4",
      "1.4.1",
      "1.10.0",
      "2.0.0",
    ]);
  });

  test("前の版と、読めない版は選ばないこと", () => {
    expect(["1.3.9", "1.3", "0", "", "1.4.0-beta", "1.4.0.1"].filter(canShowMealFeedback)).toEqual(
      [],
    );
  });
});
