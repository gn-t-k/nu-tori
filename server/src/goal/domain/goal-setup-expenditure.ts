import type { RecordId } from "../../domain/record-id";
import type { InitialExpenditureSource } from "../../expenditure-estimate/domain/expenditure-estimate";

export type GoalSetupExpenditure =
  | { source: InitialExpenditureSource; kcal: number }
  | { source: "current"; kcal: number; expenditureEstimateId: RecordId };
