import { match } from "ts-pattern";
import type { MealEntryMethod } from "./meal-entry-method";

export type MealReceivedEntry =
  | { entryMethod: Exclude<MealEntryMethod, "usual_dish" | "read_by_plugin"> }
  | { entryMethod: "usual_dish" | "read_by_plugin"; dishCount: number };

export const dishCountOfEntry = (entry: MealReceivedEntry): number | undefined =>
  match(entry)
    .with(
      { entryMethod: "usual_dish" },
      { entryMethod: "read_by_plugin" },
      ({ dishCount }) => dishCount,
    )
    .with(
      { entryMethod: "captured" },
      { entryMethod: "picked" },
      { entryMethod: "written" },
      () => undefined,
    )
    .exhaustive();
