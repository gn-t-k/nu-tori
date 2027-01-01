export const writeKinds = [
  "create",
  "update",
  "source_deleted",
  "delete",
  "respond",
  "resend_as_conversation",
  "resend",
  "answer",
  "undo",
  "retry_estimation",
  "record_as_meal",
] as const;

export type WriteKind = (typeof writeKinds)[number];
