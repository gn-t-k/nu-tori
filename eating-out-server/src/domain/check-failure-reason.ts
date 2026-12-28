export const checkFailureReasons = [
  "value_rejected",
  "content_changed",
  "robots_disallowed",
  "robots_unreachable",
  "unofficial_redirect",
  "source_error",
  "unreadable",
] as const;
export type CheckFailureReason = (typeof checkFailureReasons)[number];
