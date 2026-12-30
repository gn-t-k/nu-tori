export type LlmAttemptFailure =
  | { result: "timed_out" | "invalid_response" }
  | {
      result: "provider_error" | "bad_request";
      errorType: string;
      // 本文を観測に足さない（docs/agents/server-llm.md、ADR-0017）
      providerError: unknown;
    };
