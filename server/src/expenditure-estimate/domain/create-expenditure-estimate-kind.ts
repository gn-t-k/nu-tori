import { createServerOnlyKind } from "../../domain/sync-ledger/create-server-only-kind";
import type { RecordKind } from "../../domain/sync-ledger/record-kind";
import type { ExpenditureEstimate } from "./expenditure-estimate";
import type { ExpenditureEstimateStore } from "./expenditure-estimate-store";

export const createExpenditureEstimateKind = (
  store: ExpenditureEstimateStore,
): RecordKind<"expenditure_estimate", never, ExpenditureEstimate> =>
  createServerOnlyKind({ name: "expenditure_estimate", whenGone: "never", find: store.find });
