import { beforeEach, describe, expect, test, vi, type MockInstance } from "vitest";
import { mockExchangeAppleAuthorizationCodeOk } from "../../auth/exchange-apple-authorization-code/exchange-apple-authorization-code.mock";
import { mockAppleKeysEndpointOk } from "../../auth/testing";
import { LlmCallBadRequestError } from "../../domain/llm-call-bad-request-error";
import { LlmCallError } from "../../domain/llm-call-error";
import { LlmCallTimedOutError } from "../../domain/llm-call-timed-out-error";
import { generateRecordId } from "../../domain/record-id";
import { runEstimationAlarm } from "../../estimation/http/testing/run-estimation-alarm";
import { useFakeClock } from "../../estimation/http/testing/use-fake-clock";
import { enableUsageEventSending } from "../../http/sync-routes/testing/enable-usage-event-sending";
import { pushSyncWrites } from "../../http/sync-routes/testing/push-sync-writes";
import { signInTestAccount } from "../../http/testing";
import { mockCaptureExceptionOk } from "../../observability/capture-exception.mock";
import {
  mockPostHogCaptureEndpointOk,
  readPostHogCapturedEvents,
} from "../../observability/testing";
import { createSentTextWrite } from "../../sent-text/http/testing/create-sent-text-write";
import { mockCreateConversationProviderError } from "../durable-object/create-conversation-provider/create-conversation-provider.mock";

describe("返事の試みが、原因の無い提供元のエラー2回・時間切れ・400 の順に失敗したとき", () => {
  let accountId: string;
  let streamEnded: LlmCallError;
  let badRequest: Error;
  let captureExceptionSpy: ReturnType<typeof mockCaptureExceptionOk>;
  let captureSpy: ReturnType<typeof mockPostHogCaptureEndpointOk>;
  let logSpy: MockInstance<typeof console.log>;
  beforeEach(async () => {
    mockAppleKeysEndpointOk();
    mockExchangeAppleAuthorizationCodeOk();
    const account = await signInTestAccount(generateRecordId());
    accountId = account.accountId;
    const clock = useFakeClock(Date.now() + 86_400_000);
    streamEnded = new LlmCallError({ errorType: "stream_ended" });
    badRequest = new Error("Bad Request");
    captureExceptionSpy = mockCaptureExceptionOk();
    await enableUsageEventSending(accountId);
    captureSpy = mockPostHogCaptureEndpointOk();
    logSpy = vi.spyOn(console, "log");
    await pushSyncWrites(account.sessionToken, { writes: [createSentTextWrite()] });
    for (const error of [
      streamEnded,
      streamEnded,
      new LlmCallTimedOutError(),
      new LlmCallBadRequestError({ errorType: "invalid_request_error", cause: badRequest }),
    ]) {
      mockCreateConversationProviderError({ failingCall: "generate_reply", error });
      await runEstimationAlarm(accountId);
      clock.advance(3_600_000);
    }
  });

  test("原因があれば原因を、無ければ失敗そのものを Sentry に送り、時間切れは送らないこと", () => {
    expect(captureExceptionSpy.mock.calls.map(([error]) => error)).toEqual([
      streamEnded,
      streamEnded,
      badRequest,
    ]);
  });

  test("アラームの呼び出しのログに、結果とエラーの種類だけを出すこと", () => {
    expect(logSpy.mock.calls.flatMap(([entry]) => entry?.replyAttempts ?? [])).toEqual([
      { result: "provider_error", errorType: "stream_ended" },
      { result: "provider_error", errorType: "stream_ended" },
      { result: "timed_out" },
      { result: "bad_request", errorType: "invalid_request_error" },
    ]);
  });

  test("試みごとの出来事に、その試みのエラーの種類を載せること", () => {
    expect(
      readPostHogCapturedEvents(captureSpy)
        .filter(({ event }) => event === "reply_attempt_ended")
        .map(({ properties }) => properties),
    ).toEqual([
      { result: "provider_error", provider_error_type: "stream_ended", $geoip_disable: true },
      { result: "provider_error", provider_error_type: "stream_ended", $geoip_disable: true },
      { result: "timed_out", $geoip_disable: true },
      {
        result: "bad_request",
        provider_error_type: "invalid_request_error",
        $geoip_disable: true,
      },
    ]);
  });

  test("生成ごとの出来事に、起きた順のエラーの種類を重ねずに載せること", () => {
    expect(
      readPostHogCapturedEvents(captureSpy)
        .filter(({ event }) => event === "reply_generation_ended")
        .map(({ properties }) => properties["provider_error_types"]),
    ).toEqual([["stream_ended", "invalid_request_error"]]);
  });
});
