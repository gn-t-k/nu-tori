import type { RecordId } from "../../domain/record-id";

export type ExpenditureEstimate = {
  id: RecordId;
  effectiveOn: string;
  expenditureKcal: number;
  estimatedAt: Date;
  initialSource: InitialExpenditureSource | undefined;
};

export const initialExpenditureSources = ["back_calculated", "formula"] as const;

export type InitialExpenditureSource = (typeof initialExpenditureSources)[number];

export const expenditureDeviationDirections = ["positive", "negative", "zero"] as const;

export type ExpenditureDeviationDirection = (typeof expenditureDeviationDirections)[number];
