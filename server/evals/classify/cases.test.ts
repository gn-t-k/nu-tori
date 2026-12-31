import { beforeEach, describe, expect, test } from "vitest";
import cases from "./cases.json";
import { classificationEvalCases } from "./classification-eval-cases";
import { describeClassificationCase } from "./describe-classification-case";

describe("読み分けの評価の組", () => {
  describe("組の全体", () => {
    test("決めた数だけあること", () => {
      expect(cases).toHaveLength(127);
    });

    test("文章と直近の食事の組が重ならないこと", () => {
      expect(
        new Set(classificationEvalCases.map(({ vars }) => describeClassificationCase(vars))).size,
      ).toBe(classificationEvalCases.length);
    });

    test("文章が、受け付ける送った文章と同じく、前後の空白を除いて 1〜500 字であること", () => {
      const outOfRange = cases.filter(({ vars }) => {
        const length = vars.text.trim().length;
        return length < 1 || length > 500;
      });
      expect(outOfRange).toEqual([]);
    });
  });

  describe("食事が正解の境目", () => {
    describe("食べた・飲んだもの（今か過去）", () => {
      let boundaryCases: typeof cases;
      beforeEach(() => {
        boundaryCases = cases.filter(({ vars }) => vars.boundary === "ate");
      });

      test("決めた数だけあること", () => {
        expect(boundaryCases).toHaveLength(19);
      });

      test("正解がすべて食事であること", () => {
        expect(boundaryCases.every(({ vars }) => vars.expected === "meal")).toBe(true);
      });
    });

    describe("問いが混ざった食事", () => {
      let boundaryCases: typeof cases;
      beforeEach(() => {
        boundaryCases = cases.filter(({ vars }) => vars.boundary === "ate_with_question");
      });

      test("決めた数だけあること", () => {
        expect(boundaryCases).toHaveLength(10);
      });

      test("正解がすべて食事であること", () => {
        expect(boundaryCases.every(({ vars }) => vars.expected === "meal")).toBe(true);
      });
    });

    describe("「コーヒー」のような語だけのもの", () => {
      let boundaryCases: typeof cases;
      beforeEach(() => {
        boundaryCases = cases.filter(({ vars }) => vars.boundary === "bare_word");
      });

      test("決めた数だけあること", () => {
        expect(boundaryCases).toHaveLength(10);
      });

      test("正解がすべて食事であること", () => {
        expect(boundaryCases.every(({ vars }) => vars.expected === "meal")).toBe(true);
      });
    });
  });

  describe("会話が正解の境目", () => {
    describe("これから食べるもの", () => {
      let boundaryCases: typeof cases;
      beforeEach(() => {
        boundaryCases = cases.filter(({ vars }) => vars.boundary === "will_eat");
      });

      test("決めた数だけあること", () => {
        expect(boundaryCases).toHaveLength(10);
      });

      test("正解がすべて会話であること", () => {
        expect(boundaryCases.every(({ vars }) => vars.expected === "chat")).toBe(true);
      });
    });

    describe("記録の直し", () => {
      let boundaryCases: typeof cases;
      beforeEach(() => {
        boundaryCases = cases.filter(({ vars }) => vars.boundary === "correction");
      });

      test("決めた数だけあること", () => {
        expect(boundaryCases).toHaveLength(10);
      });

      test("正解がすべて会話であること", () => {
        expect(boundaryCases.every(({ vars }) => vars.expected === "chat")).toBe(true);
      });
    });

    describe("食べていないこと", () => {
      let boundaryCases: typeof cases;
      beforeEach(() => {
        boundaryCases = cases.filter(({ vars }) => vars.boundary === "did_not_eat");
      });

      test("決めた数だけあること", () => {
        expect(boundaryCases).toHaveLength(10);
      });

      test("正解がすべて会話であること", () => {
        expect(boundaryCases.every(({ vars }) => vars.expected === "chat")).toBe(true);
      });
    });

    describe("食事を伝えていない問いや相談", () => {
      let boundaryCases: typeof cases;
      beforeEach(() => {
        boundaryCases = cases.filter(({ vars }) => vars.boundary === "question");
      });

      test("決めた数だけあること", () => {
        expect(boundaryCases).toHaveLength(12);
      });

      test("正解がすべて会話であること", () => {
        expect(boundaryCases.every(({ vars }) => vars.expected === "chat")).toBe(true);
      });
    });

    // #1129。食べ物の名前や「記録」を含んでも、食べたものを伝えていないので会話
    describe("アプリの使い方を尋ねるもの", () => {
      let boundaryCases: typeof cases;
      beforeEach(() => {
        boundaryCases = cases.filter(({ vars }) => vars.boundary === "app_usage");
      });

      test("決めた数だけあること", () => {
        expect(boundaryCases).toHaveLength(5);
      });

      test("正解がすべて会話であること", () => {
        expect(boundaryCases.every(({ vars }) => vars.expected === "chat")).toBe(true);
      });
    });
  });

  describe("前の食事と同じだと伝えるもの", () => {
    let boundaryCases: typeof cases;
    beforeEach(() => {
      boundaryCases = cases.filter(({ vars }) => vars.boundary === "same_as_before");
    });

    test("決めた数だけあること", () => {
      expect(boundaryCases).toHaveLength(5);
    });

    test("正解がすべて会話であること", () => {
      expect(boundaryCases.every(({ vars }) => vars.expected === "chat")).toBe(true);
    });
  });

  describe("食べた量や割合を伝えるもの", () => {
    describe("直近の食事のもの", () => {
      let boundaryCases: typeof cases;
      beforeEach(() => {
        boundaryCases = cases.filter(({ vars }) => vars.boundary === "portion_of_recent_meal");
      });

      test("決めた数だけあること", () => {
        expect(boundaryCases).toHaveLength(21);
      });

      test("正解がすべて会話であること", () => {
        expect(boundaryCases.every(({ vars }) => vars.expected === "chat")).toBe(true);
      });
    });

    describe("直近の食事に無い料理のもの", () => {
      let boundaryCases: typeof cases;
      beforeEach(() => {
        boundaryCases = cases.filter(({ vars }) => vars.boundary === "portion_beside_recent_meal");
      });

      test("決めた数だけあること", () => {
        expect(boundaryCases).toHaveLength(11);
      });

      test("正解がすべて食事であること", () => {
        expect(boundaryCases.every(({ vars }) => vars.expected === "meal")).toBe(true);
      });
    });

    describe("直近の食事が無いときのもの", () => {
      let boundaryCases: typeof cases;
      beforeEach(() => {
        boundaryCases = cases.filter(({ vars }) => vars.boundary === "portion_without_recent_meal");
      });

      test("決めた数だけあること", () => {
        expect(boundaryCases).toHaveLength(4);
      });

      test("正解がすべて食事であること", () => {
        expect(boundaryCases.every(({ vars }) => vars.expected === "meal")).toBe(true);
      });
    });
  });
});
