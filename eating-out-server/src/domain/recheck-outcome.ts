import type { CheckFailureReason } from "./check-failure-reason";

export type RecheckOutcome =
  | "stopped"
  | "unchanged"
  | Exclude<CheckFailureReason, "value_rejected">;
