import { beforeEach, describe, expect, test } from "vitest";
import { toRubricResult } from "./index";

describe("判定役の答えを守ることの項目ごとの結果にする", () => {
  let rubric: string[];
  beforeEach(() => {
    rubric = ["です・ます調で書いている", "自分を「AI」と呼んでいない"];
  });

  describe("どの項目にも1つずつ答え、1つが落ちたとき", () => {
    test("落ちた項目を理由つきで返し、全体を落ちたとすること", () => {
      const result = toRubricResult(rubric, [
        { rubricNumber: 2, pass: false, reason: "「AI として」と書いた" },
        { rubricNumber: 1, pass: true, reason: "です・ます調" },
      ]);
      expect(result.pass).toBe(false);
      expect(result.componentResults).toEqual([
        {
          pass: true,
          score: 1,
          reason: "です・ます調",
          assertion: { type: "llm-rubric", value: "です・ます調で書いている" },
        },
        {
          pass: false,
          score: 0,
          reason: "「AI として」と書いた",
          assertion: { type: "llm-rubric", value: "自分を「AI」と呼んでいない" },
        },
      ]);
    });
  });

  describe("答えていない項目があるとき", () => {
    test("項目ごとの結果を返さず、落ちたとすること", () => {
      const result = toRubricResult(rubric, [
        { rubricNumber: 1, pass: true, reason: "です・ます調" },
      ]);
      expect(result).toEqual({
        pass: false,
        score: 0,
        reason: "判定役が項目 1〜2 に1つずつ答えなかった（1）",
      });
    });
  });

  describe("同じ項目に2回答えたとき", () => {
    test("落ちたとすること", () => {
      const result = toRubricResult(rubric, [
        { rubricNumber: 1, pass: true, reason: "です・ます調" },
        { rubricNumber: 1, pass: true, reason: "です・ます調" },
      ]);
      expect(result.pass).toBe(false);
      expect(result.componentResults).toBeUndefined();
    });
  });
});
