export type WriteKind =
  | "create"
  | "update"
  | "source_deleted"
  | "delete"
  | "respond"
  | "resend_as_conversation"
  | "resend"
  | "answer"
  | "undo"
  | "retry_estimation";
