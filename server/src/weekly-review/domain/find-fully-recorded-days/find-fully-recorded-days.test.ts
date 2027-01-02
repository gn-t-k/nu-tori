import { describe, expect, test } from "vitest";
import testCases from "../../../../../shared/fully-recorded-days.test-cases.json";
import type { MainMealSlot } from "../../../meal/domain/meal-slot";
import {
  type MissingMealAnswerOfSlots,
  missingMealAnswers,
} from "../../../missing-meal-question/domain/missing-meal-question";
import { findFullyRecordedDays } from "./index";

const slotsInTestCases = [
  { name: "breakfast", slot: "朝" },
  { name: "lunch", slot: "昼" },
  { name: "dinner", slot: "夜" },
] as const satisfies readonly { name: string; slot: MainMealSlot }[];

describe("全部書けた日", () => {
  test.for(testCases)(
    "$name とき、端末と同じ日を返すこと",
    ({ firstDay, lastDay, days, missingMealAnswers: answers, expected }) => {
      const kcalOf = (kcals: Partial<Record<string, number>>) =>
        Object.fromEntries(
          slotsInTestCases.flatMap(({ name, slot }) =>
            kcals[name] === undefined ? [] : [[slot, kcals[name]]],
          ),
        );
      const answerOf: Partial<Record<string, string>> = answers;
      const answersOfSlots: MissingMealAnswerOfSlots = Object.fromEntries(
        slotsInTestCases.flatMap(({ name, slot }) => {
          const answer = missingMealAnswers.find((candidate) => candidate === answerOf[name]);
          return answer === undefined ? [] : [[slot, answer]];
        }),
      );
      expect(
        findFullyRecordedDays(
          { firstDay, lastDay },
          days.map(({ calendarDay, kcal, kcalOfMainSlots }) => ({
            calendarDay,
            kcal,
            kcalOfMainSlots: kcalOf(kcalOfMainSlots),
          })),
          answersOfSlots,
        ),
      ).toEqual(expected);
    },
  );
});
