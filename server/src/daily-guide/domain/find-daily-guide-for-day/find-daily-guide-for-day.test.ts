import { describe, expect, test } from "vitest";
import testCases from "../../../../../shared/daily-guide-for-day.test-cases.json";
import { findDailyGuideForDay } from "./index";

const dailyGuideAmounts = { energyKcal: 1850, proteinG: 105, fatG: 50, carbohydrateG: 245 };

describe("その日の1日の目安", () => {
  test.for(testCases)(
    "$name とき、その日を含む目標と、その目標の当てる始まりの日がその日以前で最も遅い1日の目安と、その日の休みを返すこと",
    ({ calendarDay, goals, dailyGuides, goalId, dailyGuideId, restId }) => {
      const found = findDailyGuideForDay(
        calendarDay,
        goals.map((goal) => ({
          id: goal.id,
          startedOn: goal.startedOn,
          decidedAt: new Date(goal.decidedAt),
          endedOn: "endedOn" in goal ? goal.endedOn : undefined,
          rests: "rests" in goal ? goal.rests : [],
        })),
        dailyGuides.map((dailyGuide) => ({ ...dailyGuide, ...dailyGuideAmounts })),
      );

      expect({
        goalId: found?.goal.id ?? null,
        dailyGuideId: found?.dailyGuide?.id ?? null,
        restId: found?.rest?.id ?? null,
      }).toEqual({ goalId, dailyGuideId, restId });
      expect(found?.amounts).toEqual(found?.rest?.dailyGuide ?? found?.dailyGuide);
    },
  );
});
