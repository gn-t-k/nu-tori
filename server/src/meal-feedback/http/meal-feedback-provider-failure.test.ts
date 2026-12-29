import { beforeEach, describe, expect, test, vi, type MockInstance } from "vitest";
import { mockExchangeAppleAuthorizationCodeOk } from "../../auth/exchange-apple-authorization-code/exchange-apple-authorization-code.mock";
import { mockAppleKeysEndpointOk } from "../../auth/testing";
import { addDays } from "../../domain/add-days";
import { computeCalendarDayInTimeZone } from "../../domain/compute-calendar-day-in-time-zone";
import { LlmCallBadRequestError } from "../../domain/llm-call-bad-request-error";
import { LlmCallError } from "../../domain/llm-call-error";
import { LlmCallTimedOutError } from "../../domain/llm-call-timed-out-error";
import { generateRecordId } from "../../domain/record-id";
import { mockCreateEstimationProviderOk } from "../../estimation/durable-object/create-estimation-provider/create-estimation-provider.mock";
import { runEstimationAlarm } from "../../estimation/http/testing/run-estimation-alarm";
import { useFakeClock } from "../../estimation/http/testing/use-fake-clock";
import { putMealPhoto } from "../../http/meal-photo-routes/testing/put-meal-photo";
import { pushSyncWrites } from "../../http/sync-routes/testing/push-sync-writes";
import { signInTestAccount } from "../../http/testing";
import { createMealWrite } from "../../meal/http/testing/create-meal-write";
import { mockCaptureExceptionOk } from "../../observability/capture-exception.mock";
import { mockCreateMealFeedbackProviderError } from "../durable-object/create-meal-feedback-provider/create-meal-feedback-provider.mock";

describe("食後のフィードバックの提供元の失敗を観測に送る", () => {
  let recordMealAndRunAlarm: () => Promise<void>;
  let captureExceptionSpy: ReturnType<typeof mockCaptureExceptionOk>;
  let logSpy: MockInstance<typeof console.log>;
  beforeEach(async () => {
    mockAppleKeysEndpointOk();
    mockExchangeAppleAuthorizationCodeOk();
    const { accountId, sessionToken } = await signInTestAccount(generateRecordId());
    const tomorrow = addDays(computeCalendarDayInTimeZone(new Date(), "Asia/Tokyo"), 1);
    useFakeClock(Date.parse(`${tomorrow}T12:30:00+09:00`));
    mockCreateEstimationProviderOk();
    captureExceptionSpy = mockCaptureExceptionOk();
    logSpy = vi.spyOn(console, "log");
    recordMealAndRunAlarm = async () => {
      const photoId = generateRecordId();
      await pushSyncWrites(sessionToken, {
        writes: [createMealWrite({ meal: { photos: [{ id: photoId }] } })],
        clientState: { appVersion: "1.4.0" },
      });
      await putMealPhoto(sessionToken, photoId);
      await runEstimationAlarm(accountId);
    };
  });

  const readObserved = () => ({
    exceptions: captureExceptionSpy.mock.calls.map(([error]) => error),
    mealFeedbacks: logSpy.mock.calls.flatMap(([entry]) => entry?.mealFeedbacks ?? []),
  });

  describe("提供元のエラーに原因が無いとき", () => {
    let overloaded: LlmCallError;
    beforeEach(async () => {
      overloaded = new LlmCallError({ errorType: "overloaded_error" });
      mockCreateMealFeedbackProviderError(overloaded);
      await recordMealAndRunAlarm();
    });

    test("失敗そのものを Sentry に送り、ログには結果とエラーの種類だけを出すこと", () => {
      expect(readObserved()).toEqual({
        exceptions: [overloaded],
        mealFeedbacks: [{ result: "provider_error", errorType: "overloaded_error" }],
      });
    });
  });

  describe("400 に原因があるとき", () => {
    let badRequest: Error;
    beforeEach(async () => {
      badRequest = new Error("Bad Request");
      mockCreateMealFeedbackProviderError(
        new LlmCallBadRequestError({ errorType: "invalid_request_error", cause: badRequest }),
      );
      await recordMealAndRunAlarm();
    });

    test("原因を包まずに Sentry に送り、ログには結果とエラーの種類だけを出すこと", () => {
      expect(readObserved()).toEqual({
        exceptions: [badRequest],
        mealFeedbacks: [{ result: "bad_request", errorType: "invalid_request_error" }],
      });
    });
  });

  describe("時間切れのとき", () => {
    beforeEach(async () => {
      mockCreateMealFeedbackProviderError(new LlmCallTimedOutError());
      await recordMealAndRunAlarm();
    });

    test("Sentry には送らず、ログに結果だけを出すこと", () => {
      expect(readObserved()).toEqual({
        exceptions: [],
        mealFeedbacks: [{ result: "timed_out", errorType: undefined }],
      });
    });
  });
});
