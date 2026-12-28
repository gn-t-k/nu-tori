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

  describe("直し方の期待があるとき", () => {
    let config: ReplyShapeConfig;
    beforeEach(() => {
      config = {
        maxLength: 10,
        referableMealIds: [],
        expectedMealIds: [],
        acceptedCorrections: [["ご飯 を削除"], []],
      };
    });

    test("期待の1つと同じなら通ること", () => {
      expect(
        judgeReplyShape("返事", { config, metadata: { mealIds: [], corrections: ["ご飯 を削除"] } })
          .pass,
      ).toBe(true);
    });

    test("期待に直し方なしがあり、直し方が無ければ通ること", () => {
      expect(
        judgeReplyShape("返事", { config, metadata: { mealIds: [], corrections: [] } }).pass,
      ).toBe(true);
    });

    test("どれとも違えば落ち、理由に直し方と期待が出ること", () => {
      expect(
        judgeReplyShape("返事", { config, metadata: { mealIds: [], corrections: ["鮭 を削除"] } }),
      ).toEqual({
        pass: false,
        score: 0,
        reason: "直し方が期待と違う: 鮭 を削除（期待: ご飯 を削除 か なし）",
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
      };
      metadata = { mealIds: [], corrections: [] };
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
        };
        metadata = { mealIds: [unknown], corrections: [] };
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
        };
      });

      describe("指し示しているとき", () => {
        let metadata: unknown;
        beforeEach(() => {
          metadata = { mealIds: [ramen, salad], corrections: [] };
        });

        test("通ること", () => {
          expect(judgeReplyShape(output, { config, metadata }).pass).toBe(true);
        });
      });

      describe("指し示していないとき", () => {
        let metadata: unknown;
        beforeEach(() => {
          metadata = { mealIds: [ramen], corrections: [] };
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
        };
        metadata = undefined;
      });

      test("設定の誤りとして投げること", () => {
        expect(() => judgeReplyShape(output, { config, metadata })).toThrow(
          "返事の提供元が metadata の mealIds と corrections を返していない",
        );
      });
    });
  });
});
