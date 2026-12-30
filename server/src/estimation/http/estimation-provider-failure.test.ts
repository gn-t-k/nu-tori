import { beforeEach, describe, expect, test, vi, type MockInstance } from "vitest";
import { mockExchangeAppleAuthorizationCodeOk } from "../../auth/exchange-apple-authorization-code/exchange-apple-authorization-code.mock";
import { mockAppleKeysEndpointOk } from "../../auth/testing";
import { LlmCallBadRequestError } from "../../domain/llm-call-bad-request-error";
import { LlmCallError } from "../../domain/llm-call-error";
import { LlmCallTimedOutError } from "../../domain/llm-call-timed-out-error";
import { generateRecordId } from "../../domain/record-id";
import { enableUsageEventSending } from "../../http/sync-routes/testing/enable-usage-event-sending";
import { readRows } from "../../http/sync-routes/testing/read-rows";
import { signInTestAccount } from "../../http/testing";
import { mockCaptureExceptionOk } from "../../observability/capture-exception.mock";
import {
  mockPostHogCaptureEndpointOk,
  readPostHogCapturedEvents,
} from "../../observability/testing";
import { mockCreateEstimationProviderError } from "../durable-object/create-estimation-provider/create-estimation-provider.mock";
import { recordPhotographedMeal } from "./testing/record-photographed-meal";
import { runEstimationAlarm } from "./testing/run-estimation-alarm";
import { useFakeClock } from "./testing/use-fake-clock";

describe("推定の試みが、時間切れ・400・提供元のエラーの順に失敗したとき", () => {
  let accountId: string;
  let badRequest: Error;
  let overloaded: Error;
  let captureExceptionSpy: ReturnType<typeof mockCaptureExceptionOk>;
  let captureSpy: ReturnType<typeof mockPostHogCaptureEndpointOk>;
  let logSpy: MockInstance<typeof console.log>;
  beforeEach(async () => {
    mockAppleKeysEndpointOk();
    mockExchangeAppleAuthorizationCodeOk();
    const account = await signInTestAccount(generateRecordId());
    accountId = account.accountId;
    const clock = useFakeClock(Date.now() + 86_400_000);
    badRequest = new Error("Bad Request");
    overloaded = new Error("Overloaded");
    captureExceptionSpy = mockCaptureExceptionOk();
    await enableUsageEventSending(accountId);
    captureSpy = mockPostHogCaptureEndpointOk();
    logSpy = vi.spyOn(console, "log");
    mockCreateEstimationProviderError(new LlmCallTimedOutError());
    await recordPhotographedMeal(account.sessionToken);
    await runEstimationAlarm(accountId);
    for (const error of [
      new LlmCallBadRequestError({ errorType: "invalid_request_error", cause: badRequest }),
      new LlmCallError({ errorType: "overloaded_error", cause: overloaded }),
    ]) {
      mockCreateEstimationProviderError(error);
      clock.advance(3_600_000);
      await runEstimationAlarm(accountId);
    }
  });

  test("400 と提供元のエラーだけに、エラーの種類を書くこと", async () => {
    expect(
      await readRows(
        accountId,
        "SELECT result, error_type FROM estimation_attempt_results LEFT JOIN estimation_attempt_errors USING (estimation_attempt_id) ORDER BY ended_at",
      ),
    ).toEqual([
      { result: "timed_out", error_type: null },
      { result: "bad_request", error_type: "invalid_request_error" },
      { result: "provider_error", error_type: "overloaded_error" },
    ]);
  });

  test("時間切れは Sentry に送らず、400 と提供元のエラーは包まずに送ること", () => {
    expect(captureExceptionSpy.mock.calls.map(([error]) => error)).toEqual([
      badRequest,
      overloaded,
    ]);
  });

  test("アラームの呼び出しのログに、結果と失敗した段とエラーの種類だけを出すこと", () => {
    expect(logSpy.mock.calls.flatMap(([entry]) => entry?.estimationAttempts ?? [])).toEqual([
      { result: "timed_out", failedStage: "identify_dishes" },
      {
        result: "bad_request",
        failedStage: "identify_dishes",
        errorType: "invalid_request_error",
      },
      {
        result: "provider_error",
        failedStage: "identify_dishes",
        errorType: "overloaded_error",
      },
    ]);
  });

  test("推定ごとの出来事に、起きた順のエラーの種類を載せること", () => {
    expect(
      readPostHogCapturedEvents(captureSpy)
        .filter(({ event }) => event === "estimation_ended")
        .map(({ properties }) => properties["provider_error_types"]),
    ).toEqual([["invalid_request_error", "overloaded_error"]]);
  });
});
