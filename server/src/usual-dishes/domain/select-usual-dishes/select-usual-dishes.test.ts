import { beforeEach, describe, expect, test } from "vitest";
import { generateRecordId, type RecordId } from "../../../domain/record-id";
import { selectUsualDishes, type UsualDishSource } from "./index";

const latestMealEatenAt = new Date("2026-12-12T08:00:00+09:00");
const hourMs = 60 * 60 * 1000;

const hoursBeforeLatest = (hours: number): Date =>
  new Date(latestMealEatenAt.getTime() - hours * hourMs);

const dish = (
  overrides: Partial<Omit<UsualDishSource, "meal">> & {
    meal?: Partial<UsualDishSource["meal"]>;
  } = {},
): UsualDishSource => ({
  dishId: generateRecordId(),
  name: "プロテイン",
  currentIngredientCount: 1,
  estimationStatus: undefined,
  ...overrides,
  meal: {
    eatenAt: latestMealEatenAt,
    sentAt: latestMealEatenAt,
    estimationStatus: "estimated",
    ...overrides.meal,
  },
});

describe("いつもの料理の選び方", () => {
  describe("範囲", () => {
    describe("いちばん新しい食事と同じ時刻に食べた料理", () => {
      let source: UsualDishSource;
      beforeEach(() => {
        source = dish({ meal: { eatenAt: latestMealEatenAt } });
      });

      test("入れること", () => {
        expect(selectUsualDishes({ latestMealEatenAt, dishes: [source] })).toEqual([source.dishId]);
      });
    });

    describe("ちょうど 28 × 24 時間前に食べた料理", () => {
      let source: UsualDishSource;
      beforeEach(() => {
        source = dish({ meal: { eatenAt: hoursBeforeLatest(28 * 24) } });
      });

      test("入れること", () => {
        expect(selectUsualDishes({ latestMealEatenAt, dishes: [source] })).toEqual([source.dishId]);
      });
    });

    describe("28 × 24 時間より 1 ミリ秒前に食べた料理", () => {
      let source: UsualDishSource;
      beforeEach(() => {
        source = dish({ meal: { eatenAt: new Date(hoursBeforeLatest(28 * 24).getTime() - 1) } });
      });

      test("入れないこと", () => {
        expect(selectUsualDishes({ latestMealEatenAt, dishes: [source] })).toEqual([]);
      });
    });
  });

  describe("入れる料理と入れない料理", () => {
    describe("推定できた食事の、推定し直しをしていない料理", () => {
      let source: UsualDishSource;
      beforeEach(() => {
        source = dish({});
      });

      test("入れること", () => {
        expect(selectUsualDishes({ latestMealEatenAt, dishes: [source] })).toEqual([source.dishId]);
      });
    });

    describe("推定し直しで推定できた料理", () => {
      let source: UsualDishSource;
      beforeEach(() => {
        source = dish({ estimationStatus: "estimated" });
      });

      test("入れること", () => {
        expect(selectUsualDishes({ latestMealEatenAt, dishes: [source] })).toEqual([source.dishId]);
      });
    });

    describe("料理なしの食事に、あとから足して推定できた料理", () => {
      let source: UsualDishSource;
      beforeEach(() => {
        source = dish({ estimationStatus: "estimated", meal: { estimationStatus: "no_dishes" } });
      });

      test("入れること", () => {
        expect(selectUsualDishes({ latestMealEatenAt, dishes: [source] })).toEqual([source.dishId]);
      });
    });

    describe("推定できなかった食事に、あとから足して推定できた料理", () => {
      let source: UsualDishSource;
      beforeEach(() => {
        source = dish({ estimationStatus: "estimated", meal: { estimationStatus: "failed" } });
      });

      test("入れること", () => {
        expect(selectUsualDishes({ latestMealEatenAt, dishes: [source] })).toEqual([source.dishId]);
      });
    });

    describe("写真を待っている食事の料理", () => {
      let source: UsualDishSource;
      beforeEach(() => {
        source = dish({ meal: { estimationStatus: "awaiting_photos" } });
      });

      test("入れないこと", () => {
        expect(selectUsualDishes({ latestMealEatenAt, dishes: [source] })).toEqual([]);
      });
    });

    describe("推定中の食事の料理", () => {
      let source: UsualDishSource;
      beforeEach(() => {
        source = dish({ meal: { estimationStatus: "estimating" } });
      });

      test("入れないこと", () => {
        expect(selectUsualDishes({ latestMealEatenAt, dishes: [source] })).toEqual([]);
      });
    });

    describe("翌日に推定する食事の料理", () => {
      let source: UsualDishSource;
      beforeEach(() => {
        source = dish({ meal: { estimationStatus: "deferred_to_next_day" } });
      });

      test("入れないこと", () => {
        expect(selectUsualDishes({ latestMealEatenAt, dishes: [source] })).toEqual([]);
      });
    });

    describe("サブスクリプションを待っている食事の料理", () => {
      let source: UsualDishSource;
      beforeEach(() => {
        source = dish({ meal: { estimationStatus: "awaiting_subscription" } });
      });

      test("入れないこと", () => {
        expect(selectUsualDishes({ latestMealEatenAt, dishes: [source] })).toEqual([]);
      });
    });

    describe("推定し直しの推定中の料理", () => {
      let source: UsualDishSource;
      beforeEach(() => {
        source = dish({ estimationStatus: "estimating" });
      });

      test("入れないこと", () => {
        expect(selectUsualDishes({ latestMealEatenAt, dishes: [source] })).toEqual([]);
      });
    });

    describe("推定し直しを翌日にする料理", () => {
      let source: UsualDishSource;
      beforeEach(() => {
        source = dish({ estimationStatus: "deferred_to_next_day" });
      });

      test("入れないこと", () => {
        expect(selectUsualDishes({ latestMealEatenAt, dishes: [source] })).toEqual([]);
      });
    });

    describe("推定し直しがサブスクリプションを待っている料理", () => {
      let source: UsualDishSource;
      beforeEach(() => {
        source = dish({ estimationStatus: "awaiting_subscription" });
      });

      test("入れないこと", () => {
        expect(selectUsualDishes({ latestMealEatenAt, dishes: [source] })).toEqual([]);
      });
    });

    describe("推定し直しが料理なしだった料理", () => {
      let source: UsualDishSource;
      beforeEach(() => {
        source = dish({ estimationStatus: "no_dishes" });
      });

      test("入れないこと", () => {
        expect(selectUsualDishes({ latestMealEatenAt, dishes: [source] })).toEqual([]);
      });
    });

    describe("推定し直しができなかった料理", () => {
      let source: UsualDishSource;
      beforeEach(() => {
        source = dish({ estimationStatus: "failed" });
      });

      test("入れないこと", () => {
        expect(selectUsualDishes({ latestMealEatenAt, dishes: [source] })).toEqual([]);
      });
    });

    describe("今の材料が無い料理", () => {
      let source: UsualDishSource;
      beforeEach(() => {
        source = dish({ currentIngredientCount: 0 });
      });

      test("入れないこと", () => {
        expect(selectUsualDishes({ latestMealEatenAt, dishes: [source] })).toEqual([]);
      });
    });
  });

  describe("名前のまとめ方", () => {
    describe("前後の空白だけが違う名前の料理", () => {
      let older: UsualDishSource;
      let newer: UsualDishSource;
      beforeEach(() => {
        older = dish({ name: "プロテイン", meal: { eatenAt: hoursBeforeLatest(1) } });
        newer = dish({ name: " プロテイン　" });
      });

      test("1つにまとめ、新しいほうを写す元にすること", () => {
        expect(selectUsualDishes({ latestMealEatenAt, dishes: [older, newer] })).toEqual([
          newer.dishId,
        ]);
      });
    });

    describe("大文字と小文字が違う名前の料理", () => {
      let older: UsualDishSource;
      let newer: UsualDishSource;
      beforeEach(() => {
        older = dish({ name: "Protein", meal: { eatenAt: hoursBeforeLatest(1) } });
        newer = dish({ name: "protein" });
      });

      test("別の料理として並べること", () => {
        expect(selectUsualDishes({ latestMealEatenAt, dishes: [older, newer] })).toEqual([
          newer.dishId,
          older.dishId,
        ]);
      });
    });

    describe("ひらがなとカタカナが違う名前の料理", () => {
      let older: UsualDishSource;
      let newer: UsualDishSource;
      beforeEach(() => {
        older = dish({ name: "ぷろていん", meal: { eatenAt: hoursBeforeLatest(1) } });
        newer = dish({ name: "プロテイン" });
      });

      test("別の料理として並べること", () => {
        expect(selectUsualDishes({ latestMealEatenAt, dishes: [older, newer] })).toEqual([
          newer.dishId,
          older.dishId,
        ]);
      });
    });
  });

  describe("並べ方と写す元", () => {
    describe("記録した回数が違う名前があるとき", () => {
      let banana: UsualDishSource;
      let olderProtein: UsualDishSource;
      let newerProtein: UsualDishSource;
      beforeEach(() => {
        banana = dish({ name: "バナナ" });
        olderProtein = dish({ meal: { eatenAt: hoursBeforeLatest(48) } });
        newerProtein = dish({ meal: { eatenAt: hoursBeforeLatest(24) } });
      });

      test("回数の多い名前を先にし、名前ごとにいちばん新しい料理を写す元にすること", () => {
        expect(
          selectUsualDishes({ latestMealEatenAt, dishes: [banana, olderProtein, newerProtein] }),
        ).toEqual([newerProtein.dishId, banana.dishId]);
      });
    });

    describe("回数が同じで、食事の時刻が違う名前があるとき", () => {
      let older: UsualDishSource;
      let newer: UsualDishSource;
      beforeEach(() => {
        older = dish({ name: "バナナ", meal: { eatenAt: hoursBeforeLatest(2) } });
        newer = dish({ meal: { eatenAt: hoursBeforeLatest(1) } });
      });

      test("元の料理の食事の時刻が新しい名前を先にすること", () => {
        expect(selectUsualDishes({ latestMealEatenAt, dishes: [older, newer] })).toEqual([
          newer.dishId,
          older.dishId,
        ]);
      });
    });

    describe("回数も食事の時刻も同じで、送った時刻が違う名前があるとき", () => {
      let sentEarlier: UsualDishSource;
      let sentLater: UsualDishSource;
      beforeEach(() => {
        sentEarlier = dish();
        sentLater = dish({
          name: "バナナ",
          meal: { sentAt: new Date(latestMealEatenAt.getTime() + hourMs) },
        });
      });

      test("送った時刻が新しい名前を先にすること", () => {
        expect(selectUsualDishes({ latestMealEatenAt, dishes: [sentEarlier, sentLater] })).toEqual([
          sentLater.dishId,
          sentEarlier.dishId,
        ]);
      });
    });

    describe("同じ名前で、食事の時刻が同じで送った時刻が違う料理があるとき", () => {
      let sentEarlier: UsualDishSource;
      let sentLater: UsualDishSource;
      beforeEach(() => {
        sentEarlier = dish();
        sentLater = dish({ meal: { sentAt: new Date(latestMealEatenAt.getTime() + hourMs) } });
      });

      test("送った時刻が新しい料理を写す元にすること", () => {
        expect(selectUsualDishes({ latestMealEatenAt, dishes: [sentEarlier, sentLater] })).toEqual([
          sentLater.dishId,
        ]);
      });
    });
  });

  describe("名前が 101 種類あるとき", () => {
    let dishes: UsualDishSource[];
    beforeEach(() => {
      dishes = Array.from({ length: 101 }, (_, index) =>
        dish({ name: `料理${index}`, meal: { eatenAt: hoursBeforeLatest(index) } }),
      );
    });

    test("新しい順に上から 100 件だけを返すこと", () => {
      expect(selectUsualDishes({ latestMealEatenAt, dishes })).toEqual(
        dishes.slice(0, 100).map(({ dishId }): RecordId => dishId),
      );
    });
  });
});
