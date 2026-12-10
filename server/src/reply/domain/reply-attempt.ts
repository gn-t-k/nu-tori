import { match } from "ts-pattern";

export type ReplyAttempt = {
  attemptedAt: Date;
  ended: { endedAt: Date; conclusion: ReplyAttemptConclusion } | undefined;
};

export type ReplyAttemptConclusion =
  | { result: "succeeded" }
  | { result: "timed_out" | "invalid_response" }
  | { result: "provider_error" | "bad_request"; errorType: string };

export const findProviderErrorType = (conclusion: ReplyAttemptConclusion): string | undefined =>
  match(conclusion)
    .with(
      { result: "succeeded" },
      { result: "timed_out" },
      { result: "invalid_response" },
      () => undefined,
    )
    .with({ result: "provider_error" }, { result: "bad_request" }, ({ errorType }) => errorType)
    .exhaustive();
