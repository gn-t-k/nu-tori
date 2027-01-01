import type { ReplyContextDaySituation } from "./reply-context";
import { type JudgedMenu, judgeMenu } from "./find-shop-items";

export type FoodToCompare = {
  name: string;
  energyKcal: number;
  proteinG: number;
  fatG: number;
  carbohydrateG: number;
  estimated: boolean;
};

export const compareWithRemaining = (
  foods: readonly FoodToCompare[],
  daySituation: ReplyContextDaySituation,
): JudgedMenu =>
  judgeMenu(
    foods.map(({ name, estimated, ...nutrients }) => ({
      name,
      section: estimated ? "見積もり" : "書かれていた値",
      sizes: [{ size: undefined, ...nutrients }],
    })),
    daySituation,
    undefined,
  );
