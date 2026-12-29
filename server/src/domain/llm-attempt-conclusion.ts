export type LlmAttemptConclusion =
  | { result: "succeeded" }
  | { result: "timed_out" | "invalid_response" }
  | { result: "provider_error" | "bad_request"; errorType: string };
