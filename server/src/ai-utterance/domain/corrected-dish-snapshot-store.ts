import type { RecordId } from "../../domain/record-id";
import type { CorrectedDishSnapshot } from "./corrected-dish-snapshot";

export type CorrectedDishSnapshotStore = {
  findOfUtterance: (aiUtteranceId: RecordId) => CorrectedDishSnapshot[];
  insert: (aiUtteranceId: RecordId, snapshot: CorrectedDishSnapshot) => void;
  removeOfUtterance: (aiUtteranceId: RecordId) => void;
  removeOfDish: (dishId: RecordId) => { aiUtteranceIds: RecordId[] };
  removeOfMeal: (mealId: RecordId) => { aiUtteranceIds: RecordId[] };
};
