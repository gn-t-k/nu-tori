import { describe, expect, test } from "vitest";
import type { DishEstimationSchedule } from "../dish-estimation-schedule";
import { computeDishEstimationStatus } from "./index";

const minutesLater = (minutes: number): Date =>
  new Date(Date.parse("2026-01-01T03:00:00Z") + minutes * 60_000);

const neverEntered = () => undefined;

const boiledEgg = { name: "ゆで卵", amount: "1個" };

const reestimation = (
  minutes: number,
  progress: "estimated" | "no_dishes" | "abandoned",
): DishEstimationSchedule => ({
  scheduleId: `reestimation-${minutes}`,
  estimationId: `estimation-${minutes}`,
  dueAt: minutesLater(minutes),
  progress,
  addition: undefined,
});

const endedAddition = (
  minutes: number,
  progress: "no_dishes" | "abandoned",
  addition: DishEstimationSchedule["addition"] = boiledEgg,
): DishEstimationSchedule => ({ ...reestimation(minutes, progress), addition });

const waitingAddition = (
  minutes: number,
  progress: "waiting" | "deferred" | "held",
): DishEstimationSchedule => ({
  scheduleId: `addition-${minutes}`,
  dueAt: minutesLater(minutes),
  progress,
  addition: boiledEgg,
});

describe("料理ごとの推定の状態", () => {
  describe("予定が無いとき", () => {
    test("値を持たないこと", () => {
      expect(computeDishEstimationStatus([], neverEntered)).toBeUndefined();
    });
  });

  describe("材料を足す推定を待っているとき", () => {
    test("まだ始めていない予定なら、足している材料の名前を添えること", () => {
      expect(computeDishEstimationStatus([waitingAddition(0, "waiting")], neverEntered)).toEqual({
        status: "estimating",
        ingredientAddition: { name: "ゆで卵", failed: false },
      });
    });

    test("翌日に回した予定なら、足している材料の名前を添えること", () => {
      expect(
        computeDishEstimationStatus(
          [waitingAddition(0, "deferred"), waitingAddition(1, "waiting")],
          neverEntered,
        ),
      ).toEqual({
        status: "deferred_to_next_day",
        ingredientAddition: { name: "ゆで卵", failed: false },
      });
    });

    test("サブスクリプションを待つ予定なら、足している材料の名前を添えること", () => {
      expect(computeDishEstimationStatus([waitingAddition(0, "held")], neverEntered)).toEqual({
        status: "awaiting_subscription",
        ingredientAddition: { name: "ゆで卵", failed: false },
      });
    });
  });

  describe("材料を足す推定が通らなかったとき", () => {
    test("ほかに予定が無い料理なら、足す前の状態に、推定できなかったことを添えること", () => {
      expect(computeDishEstimationStatus([endedAddition(10, "abandoned")], neverEntered)).toEqual({
        status: "estimated",
        ingredientAddition: { name: "ゆで卵", failed: true },
      });
    });

    test("前の推定し直しができた料理なら、足す前の状態に、推定できなかったことを添えること", () => {
      expect(
        computeDishEstimationStatus(
          [reestimation(0, "estimated"), endedAddition(10, "abandoned")],
          neverEntered,
        ),
      ).toEqual({
        status: "estimated",
        ingredientAddition: { name: "ゆで卵", failed: true },
      });
    });

    test("前の推定し直しで料理なしになった料理なら、足す前の状態に、推定できなかったことを添えること", () => {
      expect(
        computeDishEstimationStatus(
          [reestimation(0, "no_dishes"), endedAddition(10, "abandoned")],
          neverEntered,
        ),
      ).toEqual({
        status: "no_dishes",
        ingredientAddition: { name: "ゆで卵", failed: true },
      });
    });

    test("前の推定し直しができなかった料理なら、足す前の状態に、推定できなかったことを添えること", () => {
      expect(
        computeDishEstimationStatus(
          [reestimation(0, "abandoned"), endedAddition(10, "abandoned")],
          neverEntered,
        ),
      ).toEqual({
        status: "failed",
        ingredientAddition: { name: "ゆで卵", failed: true },
      });
    });

    test("前の推定し直しができず、足す推定を翌日に回した料理なら、足す前の状態に、推定できなかったことを添えること", () => {
      expect(
        computeDishEstimationStatus(
          [
            reestimation(0, "abandoned"),
            waitingAddition(1, "deferred"),
            endedAddition(10, "abandoned"),
          ],
          neverEntered,
        ),
      ).toEqual({
        status: "failed",
        ingredientAddition: { name: "ゆで卵", failed: true },
      });
    });

    test("足す推定が前にも通らなかった料理なら、足す前の状態に、推定できなかったことを添えること", () => {
      expect(
        computeDishEstimationStatus(
          [
            reestimation(0, "estimated"),
            endedAddition(1, "no_dishes", { name: "三つ葉", amount: undefined }),
            endedAddition(10, "abandoned"),
          ],
          neverEntered,
        ),
      ).toEqual({
        status: "estimated",
        ingredientAddition: { name: "ゆで卵", failed: true },
      });
    });
  });

  describe("推定が通らなかったあとに、数字を入れて材料を足したとき", () => {
    test("推定し直しの通らなかった知らせを消し、推定できたにすること", () => {
      expect(
        computeDishEstimationStatus([reestimation(0, "no_dishes")], () => minutesLater(2)),
      ).toEqual({
        status: "estimated",
        ingredientAddition: undefined,
      });
    });

    test("材料を足す推定の通らなかった知らせを消し、推定できたにすること", () => {
      expect(
        computeDishEstimationStatus(
          [reestimation(0, "abandoned"), endedAddition(1, "no_dishes")],
          () => minutesLater(2),
        ),
      ).toEqual({
        status: "estimated",
        ingredientAddition: undefined,
      });
    });
  });

  describe("数字を入れて材料を足したあとに、推定が通らなかったとき", () => {
    test("推定し直しなら、推定できなかったにすること", () => {
      expect(
        computeDishEstimationStatus([reestimation(3, "abandoned")], () => minutesLater(2)),
      ).toEqual({ status: "failed", ingredientAddition: undefined });
    });
  });
});
