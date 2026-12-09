export type ScheduledEstimationStatus =
  | "estimating"
  | "deferred_to_next_day"
  | "awaiting_subscription"
  | "estimated"
  | "no_dishes"
  | "failed";
