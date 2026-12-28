export const failureReasons = [
  "unverified_site",
  "not_published",
  "unreadable",
  "value_rejected",
  "source_error",
] as const;
export type FailureReason = (typeof failureReasons)[number];

export const isFailureReason = (reason: string): reason is FailureReason =>
  failureReasons.some((known) => known === reason);
