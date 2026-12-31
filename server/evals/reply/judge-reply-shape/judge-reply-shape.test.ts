import { beforeEach, describe, expect, test } from "vitest";
import { judgeReplyShape, type ReplyShapeConfig } from "./index";

describe("返事の長さと指し示す食事を確かめる", () => {
  let salad: string;
  let ramen: string;
  let unknown: string;
  beforeEach(() => {
    salad = "7d1c2a4e-3b5f-4c8a-9e6d-000000000112";
    ramen = "7d1c2a4e-3b5f-4c8a-9e6d-000000000103";
    unknown = "7d1c2a4e-3b5f-4c8a-9e6d-000000000999";
  });

  describe("直しの期待があるとき", () => {
    let config: ReplyShapeConfig;
    beforeEach(() => {
      config = {
        maxLength: 10,
        referableMealIds: [],
        expectedMealIds: [],
        acceptedCorrections: [["ご飯 を削除"], []],
        acceptedRepeats: [[]],
      };
    });

    test("期待の1つと同じなら通ること", () => {
      expect(
        judgeReplyShape("返事", {
          config,
          metadata: { mealIds: [], corrections: ["ご飯 を削除"], repeats: [] },
        }).pass,
      ).toBe(true);
    });

    test("期待に直しなしがあり、直しが無ければ通ること", () => {
      expect(
        judgeReplyShape("返事", { config, metadata: { mealIds: [], corrections: [], repeats: [] } })
          .pass,
      ).toBe(true);
    });

    test("どれとも違えば落ち、理由に直しと期待が出ること", () => {
      expect(
        judgeReplyShape("返事", {
          config,
          metadata: { mealIds: [], corrections: ["鮭 を削除"], repeats: [] },
        }),
      ).toEqual({
        pass: false,
        score: 0,
        reason: "直しが期待と違う: 鮭 を削除（期待: ご飯 を削除 か なし）",
      });
    });
  });

  describe("前の食事の記録の期待があるとき", () => {
    let config: ReplyShapeConfig;
    beforeEach(() => {
      config = {
        maxLength: 10,
        referableMealIds: [],
        expectedMealIds: [],
        acceptedCorrections: undefined,
        acceptedRepeats: [["2026-10-09T07:50 バナナ"]],
      };
    });

    test("期待と同じ食事を記録したなら通ること", () => {
      expect(
        judgeReplyShape("返事", {
          config,
          metadata: { mealIds: [], corrections: [], repeats: ["2026-10-09T07:50 バナナ"] },
        }).pass,
      ).toBe(true);
    });

    test("記録していないなら落ち、理由に期待が出ること", () => {
      expect(
        judgeReplyShape("返事", {
          config,
          metadata: { mealIds: [], corrections: [], repeats: [] },
        }),
      ).toEqual({
        pass: false,
        score: 0,
        reason: "記録した前の食事が期待と違う: なし（期待: 2026-10-09T07:50 バナナ）",
      });
    });
  });

  describe("長さ", () => {
    let config: ReplyShapeConfig;
    let metadata: unknown;
    beforeEach(() => {
      config = {
        maxLength: 10,
        referableMealIds: [salad, ramen],
        expectedMealIds: [],
        acceptedCorrections: undefined,
        acceptedRepeats: [[]],
      };
      metadata = { mealIds: [], corrections: [], repeats: [] };
    });

    describe("上限ちょうどで、指し示す食事が無いとき", () => {
      let output: string;
      beforeEach(() => {
        output = "あいうえおかきくけこ";
      });

      test("通ること", () => {
        expect(judgeReplyShape(output, { config, metadata }).pass).toBe(true);
      });
    });

    describe("上限を超えたとき", () => {
      let output: string;
      beforeEach(() => {
        output = "あいうえおかきくけこさ";
      });

      test("落ち、理由に字数が出ること", () => {
        expect(judgeReplyShape(output, { config, metadata })).toEqual({
          pass: false,
          score: 0,
          reason: "11 字（上限 10 字）",
        });
      });
    });

    describe("UTF-16 で2単位の文字（絵文字）を含むとき", () => {
      let output: string;
      beforeEach(() => {
        output = "あいうえおかきくけ🍙";
      });

      test("1字と数え、上限ちょうどで通ること", () => {
        expect(judgeReplyShape(output, { config, metadata }).pass).toBe(true);
      });
    });
  });

  describe("指し示す食事", () => {
    describe("文脈で ID を付けていない食事を指し示したとき", () => {
      let output: string;
      let config: ReplyShapeConfig;
      let metadata: unknown;
      beforeEach(() => {
        output = "直してください";
        config = {
          maxLength: 10,
          referableMealIds: [salad, ramen],
          expectedMealIds: [],
          acceptedCorrections: undefined,
          acceptedRepeats: [[]],
        };
        metadata = { mealIds: [unknown], corrections: [], repeats: [] };
      });

      test("落ちること", () => {
        expect(judgeReplyShape(output, { config, metadata })).toEqual({
          pass: false,
          score: 0,
          reason: `文脈で ID を付けていない食事を指し示した: ${unknown}`,
        });
      });
    });

    describe("指し示してほしい食事があるとき", () => {
      let output: string;
      let config: ReplyShapeConfig;
      beforeEach(() => {
        output = "直してください";
        config = {
          maxLength: 10,
          referableMealIds: [salad, ramen],
          expectedMealIds: [salad],
          acceptedCorrections: undefined,
          acceptedRepeats: [[]],
        };
      });

      describe("指し示しているとき", () => {
        let metadata: unknown;
        beforeEach(() => {
          metadata = { mealIds: [ramen, salad], corrections: [], repeats: [] };
        });

        test("通ること", () => {
          expect(judgeReplyShape(output, { config, metadata }).pass).toBe(true);
        });
      });

      describe("指し示していないとき", () => {
        let metadata: unknown;
        beforeEach(() => {
          metadata = { mealIds: [ramen], corrections: [], repeats: [] };
        });

        test("落ちること", () => {
          expect(judgeReplyShape(output, { config, metadata })).toEqual({
            pass: false,
            score: 0,
            reason: `指し示してほしい食事を指し示していない: ${salad}`,
          });
        });
      });
    });

    describe("提供元が指し示す食事を返していないとき", () => {
      let output: string;
      let config: ReplyShapeConfig;
      let metadata: unknown;
      beforeEach(() => {
        output = "こんにちは";
        config = {
          maxLength: 10,
          referableMealIds: [salad, ramen],
          expectedMealIds: [],
          acceptedCorrections: undefined,
          acceptedRepeats: [[]],
        };
        metadata = undefined;
      });

      test("設定の誤りとして投げること", () => {
        expect(() => judgeReplyShape(output, { config, metadata })).toThrow(
          "返事の提供元が metadata の mealIds と corrections と repeats を返していない",
        );
      });
    });
  });
});
