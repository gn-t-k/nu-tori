import { describe, expect, test } from "vitest";
import { type AiUsage, computeAiCost } from "./index";

describe("AI の費用の計算", () => {
  test("入力・キャッシュの読み・キャッシュの書き・出力を、それぞれの単価で足すこと", () => {
    expect(
      compute({
        inputTokens: 10_000,
        cacheReadInputTokens: 50_000,
        cacheCreationInputTokens: 40_000,
        outputTokens: 2000,
      }),
    ).toBeCloseTo(0.001 + 0.0005 + 0.005 + 0.001, 10);
  });

  test("キャッシュも合わせた入力が10万トークンを超えたら、5倍の単価にすること", () => {
    expect(
      compute({ inputTokens: 1, cacheReadInputTokens: 100_000, outputTokens: 1000 }),
    ).toBeCloseTo(0.000_000_5 + 0.005 + 0.0025, 10);
  });

  test("モデルごとの単価で計算すること", () => {
    expect(compute({ inputTokens: 200_000, outputTokens: 1000 }, "claude-sonnet-5-6")).toBeCloseTo(
      0.4 + 0.01,
      10,
    );
  });

  test("単価を知らないモデルは、知っている単価のうち、いちばん高くなるもので計算すること", () => {
    expect(compute({ inputTokens: 200_000, outputTokens: 1000 }, "test-model")).toBeCloseTo(
      0.4 + 0.01,
      10,
    );
  });

  test("検索は、1回ごとに足すこと", () => {
    expect(compute({ webSearchCount: 3 })).toBeCloseTo(0.03, 10);
  });
});

const compute = (usage: Partial<AiUsage>, model = "claude-haiku-5-5"): number =>
  computeAiCost(model, {
    inputTokens: 0,
    cacheReadInputTokens: 0,
    cacheCreationInputTokens: 0,
    outputTokens: 0,
    webSearchCount: 0,
    ...usage,
  });
