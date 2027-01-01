import type { ReplyContextDaySituation } from "./reply-context";
import { type JudgedSize, judgeForNextMeal } from "./find-shop-items";

export type FoodToCompare = {
  name: string;
  energyKcal: number;
  proteinG: number;
  fatG: number;
  carbohydrateG: number;
  estimated: boolean;
};

export type ComparedFood = { name: string; estimated: boolean; amount: JudgedSize };

export const compareWithRemaining = (
  foods: readonly FoodToCompare[],
  daySituation: Pick<ReplyContextDaySituation, "dayTotal" | "guide" | "upcoming">,
): ComparedFood[] =>
  judgeForNextMeal(
    foods.map((food) => ({ ...food, size: undefined })),
    daySituation,
  ).map(({ name, estimated, ...amount }) => ({ name, estimated, amount }));
