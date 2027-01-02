import { type DaySituation, judgeDaySituation } from "../../src/day-situation/domain";
import type { NutrientAmount } from "../../src/ingredient/domain/nutrient-amount";
import type { MainNutrients } from "../../src/ingredient/domain/main-nutrients";
import type { ReplyContext } from "../../src/reply/domain/reply-context";

export type ReplyEvalDay = Omit<ReplyContext, "structuredValues"> & {
  structuredValues: Omit<ReplyContext["structuredValues"], "daySituation">;
};

export const judgeEvalDaySituation = ({
  structuredValues: { sentAt, todayMeals, goal },
}: ReplyEvalDay): DaySituation =>
  judgeDaySituation({
    ...splitWallClock(sentAt.at),
    meals: todayMeals.map(({ mealId, eatenAt, estimation, dishes }) => ({
      id: mealId,
      eatenAt: new Date(`${eatenAt}:00Z`),
      sentAt: new Date(`${eatenAt}:00Z`),
      ...splitWallClock(eatenAt),
      dishes:
        estimation === "settled"
          ? dishes.map(({ name, nutrients }) => ({
              name,
              nutrition: toMainNutrition(nutrients),
              ingredientNames: [],
            }))
          : undefined,
    })),
    dailyGuide:
      goal?.dailyGuide === undefined
        ? undefined
        : {
            energyKcal: goal.dailyGuide.energyKcal,
            protein: goal.dailyGuide.proteinG,
            fat: goal.dailyGuide.fatG,
            carbohydrate: goal.dailyGuide.carbohydrateG,
          },
    pastDailyGuides: new Map(),
    restResumesOn: goal?.restResumesOn,
  });

const splitWallClock = (wallClock: string) => ({
  calendarDay: wallClock.slice(0, "YYYY-MM-DD".length),
  localTime: wallClock.slice("YYYY-MM-DDT".length),
});

const toMainNutrition = ({ energyKcal, proteinG, fatG, carbohydrateG }: MainNutrients) => ({
  energyKcal: readExactValue(energyKcal),
  protein: readExactValue(proteinG),
  fat: readExactValue(fatG),
  carbohydrate: readExactValue(carbohydrateG),
});

const readExactValue = (amount: NutrientAmount): number => {
  if (amount.type !== "exactly") {
    throw new Error("今日の料理の栄養は、分かる値で書く");
  }
  return amount.value;
};
