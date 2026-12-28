import { match } from "ts-pattern";
import type { RecordId } from "../../domain/record-id";
import type { RecordChangeTarget } from "../../domain/sync-ledger/record-change-target";
import type { CorrectedDishSnapshotStore } from "./corrected-dish-snapshot-store";

export const closeMealCorrectionUndo = (
  { correctedDishSnapshot }: { correctedDishSnapshot: CorrectedDishSnapshotStore },
  changed: { type: "dish"; dishId: RecordId } | { type: "meal"; mealId: RecordId },
  addChange: (change: RecordChangeTarget<"ai_utterance">) => void,
): void => {
  const { aiUtteranceIds } = match(changed)
    .with({ type: "dish" }, ({ dishId }) => correctedDishSnapshot.removeOfDish(dishId))
    .with({ type: "meal" }, ({ mealId }) => correctedDishSnapshot.removeOfMeal(mealId))
    .exhaustive();
  for (const recordId of new Set(aiUtteranceIds)) {
    addChange({ recordType: "ai_utterance", recordId });
  }
};
