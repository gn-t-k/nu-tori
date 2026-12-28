import type { RecordId } from "../../domain/record-id";
import type { RecordKindStores } from "../../domain/record-kind-stores";
import type { RecordKind, WriteDecision } from "../../domain/sync-ledger/record-kind";
import type { AiUtterance } from "./ai-utterance";
import type { AiUtteranceWrite } from "./ai-utterance-write";
import {
  type CorrectedDishRestorationStores,
  planCorrectedDishRestoration,
  type RestoredRecordType,
} from "./plan-corrected-dish-restoration";

export const createAiUtteranceKind = (
  stores: AiUtteranceKindStores,
  receivedAt: Date,
): RecordKind<"ai_utterance", AiUtteranceWrite, AiUtterance, RestoredRecordType> => ({
  name: "ai_utterance",
  writes: {
    isWrite: (write): write is AiUtteranceWrite => write.type === "undo_meal_corrections",
    decide: ({ aiUtteranceId }) => decideUndo(stores, aiUtteranceId, receivedAt),
  },
  follows: undefined,
  whenGone: "never",
  readCurrent: (id) => {
    const value = stores.aiUtterance.find(id);
    return value === undefined ? { status: "absent" } : { status: "value", value };
  },
});

type AiUtteranceKindStores = CorrectedDishRestorationStores & Pick<RecordKindStores, "aiUtterance">;

// 受け付けられないことが無い書き込み（docs/agents/sync.md）
const decideUndo = (
  stores: AiUtteranceKindStores,
  aiUtteranceId: RecordId,
  receivedAt: Date,
): WriteDecision<RestoredRecordType> => {
  if (stores.aiUtterance.find(aiUtteranceId) === undefined) {
    return { result: "unchanged", writeKind: "undo", recordId: aiUtteranceId };
  }
  const restorations = stores.correctedDishSnapshot
    .findOfUtterance(aiUtteranceId)
    .map((snapshot) => planCorrectedDishRestoration(stores, snapshot, receivedAt));
  const hasNothingToRestore = restorations.length === 0;
  return {
    result: "applied",
    writeKind: "undo",
    recordId: aiUtteranceId,
    addedChanges: restorations.flatMap(({ addedChanges }) => addedChanges),
    usageEvents: restorations.flatMap(({ usageEvents }) => usageEvents),
    commit: (receiptId, addChange) => {
      if (hasNothingToRestore) {
        return;
      }
      stores.aiUtterance.insertMealCorrectionUndo(receiptId, aiUtteranceId);
      for (const { commit } of restorations) {
        commit(receiptId, addChange);
      }
      stores.correctedDishSnapshot.removeOfUtterance(aiUtteranceId);
    },
  };
};
