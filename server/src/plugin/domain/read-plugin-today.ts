import {
  judgeDaySituation,
  type MainNutrition,
  readDaySituationSource,
  roundMealNutrition,
  type SituationDish,
  sumMealNutrition,
  toSituationDish,
} from "../../day-situation/domain";
import { computeUtcOffsetSeconds } from "../../domain/compute-utc-offset-seconds";
import type { RecordId } from "../../domain/record-id";
import type { RecordKindStores } from "../../domain/record-kind-stores";
import { computeGoalDirection } from "../../goal/domain/compute-goal-direction";
import type { GoalDirection } from "../../goal/domain/goal-direction";
import { readMealContents } from "../../meal/domain/read-meal-contents";

export type PluginToday = {
  timeZone: string;
  calendarDay: string;
  meals: readonly PluginMeal[];
  // 栄養の分からない食事（推定を待つものなど）が混じる日は undefined
  total: MainNutrition | undefined;
  guide: MainNutrition | undefined;
  remaining: MainNutrition | undefined;
  latestWeight: { weightKilograms: number; measuredAt: Date } | undefined;
  goal: PluginGoal | undefined;
};

export type PluginGoal = {
  direction: GoalDirection;
  targetWeightKg: number;
  startedOn: string;
  deadlineOn: string | undefined;
  restResumesOn: string | undefined;
};

export type PluginMeal = {
  id: RecordId;
  eatenAt: Date;
  dishes: readonly Pick<SituationDish, "name" | "nutrition">[] | undefined;
  total: MainNutrition | undefined;
};

type PluginTodayStores = Parameters<typeof readDaySituationSource>[0] &
  Pick<RecordKindStores, "weightRecord" | "goal">;

export const readPluginToday = (
  stores: PluginTodayStores,
  { timeZone, now }: { timeZone: string; now: Date },
): PluginToday => {
  const source = readDaySituationSource(
    stores,
    { at: now, utcOffsetSeconds: computeUtcOffsetSeconds(now, timeZone) },
    now,
  );
  const { mealsToday, dayTotal, guide } = judgeDaySituation(source);
  const latestWeight = stores.weightRecord.findAllInMeasuredOrder().at(-1);
  return {
    timeZone,
    calendarDay: source.calendarDay,
    meals: mealsToday.map(toPluginMeal),
    total: dayTotal,
    guide,
    remaining:
      guide === undefined || dayTotal === undefined ? undefined : subtract(guide, dayTotal),
    latestWeight:
      latestWeight === undefined
        ? undefined
        : { weightKilograms: latestWeight.weightKg, measuredAt: latestWeight.measuredAt },
    goal: readPluginGoal(stores, source.restResumesOn),
  };
};

const readPluginGoal = (
  stores: Pick<RecordKindStores, "goal">,
  restResumesOn: string | undefined,
): PluginGoal | undefined => {
  const goal = stores.goal.findCurrent();
  return goal === undefined
    ? undefined
    : {
        direction: computeGoalDirection(goal),
        targetWeightKg: goal.targetWeightKg,
        startedOn: goal.startedOn,
        deadlineOn: goal.weightChange?.deadlineOn,
        restResumesOn,
      };
};

export const readPluginMeal = (stores: PluginTodayStores, mealId: RecordId): PluginMeal => {
  const contents = readMealContents(stores, mealId);
  if (contents === undefined) {
    throw new Error(`記録した食事が無い: ${mealId}`);
  }
  const dishes =
    contents.estimation === "settled" ? contents.dishes.map(toSituationDish) : undefined;
  return toPluginMeal({
    ...roundMealNutrition({ dishes }),
    id: mealId,
    eatenAt: contents.meal.eatenAt,
    total: sumMealNutrition([{ dishes }]),
  });
};

const toPluginMeal = ({
  id,
  eatenAt,
  dishes,
  total,
}: Omit<PluginMeal, "dishes"> & {
  dishes: readonly SituationDish[] | undefined;
}): PluginMeal => ({
  id,
  eatenAt,
  dishes: dishes?.map(({ name, nutrition }) => ({ name, nutrition })),
  total,
});

const subtract = (guide: MainNutrition, total: MainNutrition): MainNutrition => ({
  energyKcal: guide.energyKcal - total.energyKcal,
  protein: guide.protein - total.protein,
  fat: guide.fat - total.fat,
  carbohydrate: guide.carbohydrate - total.carbohydrate,
});
