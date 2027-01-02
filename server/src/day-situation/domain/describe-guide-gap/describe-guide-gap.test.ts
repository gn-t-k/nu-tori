import { describe, expect, test } from "vitest";
import { describeGuideGap } from "./index";

const guide = { energyKcal: 1600, protein: 100, fat: 45, carbohydrate: 200 };

describe("1日の目安との差を文にする", () => {
  test("届いていないとき、どれも残りを書くこと", () => {
    expect(
      describeGuideGap({
        eaten: { energyKcal: 1439, protein: 90, fat: 40, carbohydrate: 180 },
        guide,
      }),
    ).toBe("カロリーはあと 161 kcal、たんぱく質はあと 10 g、脂質はあと 5 g、炭水化物はあと 20 g");
  });

  test("カロリーが目安どおりなら、脂質と炭水化物が目安より多くても、超えたと書かないこと", () => {
    expect(
      describeGuideGap({
        eaten: { energyKcal: 1665, protein: 103, fat: 60, carbohydrate: 216 },
        guide,
      }),
    ).toBe(
      "カロリーは目安どおり、たんぱく質は目安に届いた、脂質は 60 g 食べている、炭水化物は 216 g 食べている",
    );
  });

  test("カロリーが超えたとき、脂質と炭水化物も超えた量を書き、たんぱく質は届いたと書くこと", () => {
    expect(
      describeGuideGap({
        eaten: { energyKcal: 1761, protein: 130, fat: 46, carbohydrate: 216 },
        guide,
      }),
    ).toBe(
      "カロリーは 161 kcal 超えている、たんぱく質は目安に届いた、脂質は 1 g 超えている、炭水化物は 16 g 超えている",
    );
  });
});
