import { match } from "ts-pattern";
import type { MealEntryMethod } from "./meal-entry-method";

export type MealReceivedEntry =
  | { entryMethod: Exclude<MealEntryMethod, "usual_dish"> }
  | { entryMethod: "usual_dish"; dishCount: number };

export const dishCountOfEntry = (entry: MealReceivedEntry): number | undefined =>
  match(entry)
    .with({ entryMethod: "usual_dish" }, ({ dishCount }) => dishCount)
    .with(
      { entryMethod: "captured" },
      { entryMethod: "picked" },
      { entryMethod: "written" },
      () => undefined,
    )
    .exhaustive();
