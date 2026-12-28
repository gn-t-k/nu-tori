export type ForgetNameAnswer =
  | { result: "forgotten" }
  | { result: "unknown_name" }
  | { result: "refused"; reason: "formal_name" | "registered_name" };
