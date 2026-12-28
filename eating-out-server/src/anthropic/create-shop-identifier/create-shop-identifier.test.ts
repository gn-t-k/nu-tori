import { beforeEach, describe, expect, type MockInstance, test, vi } from "vitest";
import type { Identification } from "../../domain/shop-identifier";
import { createShopIdentifier } from "./index";

describe("AI への店の見分けの頼み方", () => {
  let fetchSpy: MockInstance<typeof fetch>;
  beforeEach(() => {
    fetchSpy = vi.spyOn(globalThis, "fetch");
  });

  test("道具を渡さず、聞かれた言葉を messages にだけ入れること", async () => {
    fetchSpy.mockResolvedValue(reply({ text: '{"shops":[]}' }));
    await identify();
    const { messages, ...rest } = await readBody(fetchSpy);
    expect(JSON.stringify(messages)).toContain(words);
    expect(JSON.stringify(rest)).not.toContain(words);
    expect(rest).not.toHaveProperty("tools");
  });

  test("考えた跡のあとの答えと、使ったトークンの数を読むこと", async () => {
    fetchSpy.mockResolvedValue(
      reply({ text: '{"shops":[{"name":"見本食堂","domains":["sample.example"]}]}' }),
    );
    expect(await identify()).toEqual({
      result: "answered",
      shops: [{ name: "見本食堂", domains: ["sample.example"] }],
      usage,
    });
  });

  test("途中で切れた答えと、形の違う答えは、トークンの数を付けて失敗にすること", async () => {
    fetchSpy
      .mockResolvedValueOnce(reply({ text: '{"shops":[{"na', stopReason: "max_tokens" }))
      .mockResolvedValueOnce(reply({ text: '{"shops":[{"name":1}]}' }));
    expect([await identify(), await identify()]).toEqual([
      { result: "failed", errorType: "unreadable_after_max_tokens", usage },
      { result: "failed", errorType: "unreadable_after_end_turn", usage },
    ]);
  });

  test("断られた呼び出しは、種類だけを伝えて失敗にすること", async () => {
    fetchSpy.mockResolvedValue(refuse());
    expect(await identify()).toEqual({
      result: "failed",
      errorType: "invalid_request_error",
      usage: undefined,
    });
  });

  test("月の上限で断られたら、混んでいるときの断りと分けて伝えること", async () => {
    fetchSpy
      .mockImplementationOnce(async () => limitRate("enforced_spend_limit_reached"))
      .mockImplementationOnce(async () => limitRate("enforced_spend_limit_reached"))
      .mockImplementation(async () => limitRate("ramp_limit_exceeded"));
    expect([await identify(), await identify()]).toMatchObject([
      { errorType: "enforced_spend_limit_reached" },
      { errorType: "rate_limit_error" },
    ]);
  });

  test("混んでいて断られたら、1回だけ送り直すこと", async () => {
    fetchSpy.mockImplementation(async () => overload());
    expect(await identify()).toMatchObject({ result: "failed", errorType: "overloaded_error" });
    expect(fetchSpy).toHaveBeenCalledTimes(2);
  });

  test("合図が切れたら、通信も切り、打ち切りとして失敗にすること", async () => {
    const limit = new AbortController();
    fetchSpy.mockImplementation(
      (_, init) =>
        new Promise((_resolve, reject) => {
          init?.signal?.addEventListener("abort", () =>
            reject(new DOMException("aborted", "AbortError")),
          );
          limit.abort();
        }),
    );
    expect(await identify(limit.signal)).toEqual({
      result: "failed",
      errorType: "aborted",
      usage: undefined,
    });
    expect(fetchSpy).toHaveBeenCalledTimes(1);
  });

  test("鍵が無いか空なら、見分ける口を作らないこと", () => {
    expect([createShopIdentifier({}), createShopIdentifier({ ANTHROPIC_API_KEY: "" })]).toEqual([
      undefined,
      undefined,
    ]);
  });
});

const usage = { inputTokens: 1200, outputTokens: 80 };

const words = "みほん";

const identify = async (
  signal = new AbortController().signal,
): Promise<Identification | undefined> =>
  createShopIdentifier({ ANTHROPIC_API_KEY: "test-key" })?.identify(
    { registeredNames: ["見本食堂", "見本カフェ"], words },
    signal,
  );

const reply = ({ text, stopReason = "end_turn" }: { text: string; stopReason?: string }) =>
  Response.json({
    id: "msg_test",
    type: "message",
    role: "assistant",
    model: "claude-sonnet-5-6",
    content: [
      { type: "thinking", thinking: "", signature: "test" },
      { type: "text", text },
    ],
    stop_reason: stopReason,
    stop_sequence: null,
    usage: { input_tokens: usage.inputTokens, output_tokens: usage.outputTokens },
  });

const refuse = () =>
  Response.json(
    { type: "error", error: { type: "invalid_request_error", message: "上限" } },
    { status: 400 },
  );

const limitRate = (errorCode: string) =>
  Response.json(
    {
      type: "error",
      error: { type: "rate_limit_error", message: "上限", details: { error_code: errorCode } },
    },
    { status: 429, headers: { "retry-after-ms": "1" } },
  );

const overload = () =>
  Response.json(
    { type: "error", error: { type: "overloaded_error", message: "混雑" } },
    { status: 529, headers: { "retry-after-ms": "1" } },
  );

const readBody = async (spy: MockInstance<typeof fetch>) => {
  const init = spy.mock.calls[0]?.[1];
  return JSON.parse(await new Response(init?.body).text());
};
