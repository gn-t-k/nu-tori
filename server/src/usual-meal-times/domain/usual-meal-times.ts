import type { MainMealSlot } from "../../meal/domain/meal-slot";

export type UsualMealTime = { slot: MainMealSlot; minuteOfDay: number };

export type UsualMealTimes = { times: readonly [UsualMealTime, ...UsualMealTime[]] };
