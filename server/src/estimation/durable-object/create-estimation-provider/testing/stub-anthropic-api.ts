import Anthropic from "@anthropic-ai/sdk";

export const stubAnthropicApi = (reply: (signal: AbortSignal | undefined) => Promise<Response>) => {
  const requests: { url: string; authorization: string | null; body: unknown }[] = [];
  const client = new Anthropic({
    apiKey: "test-anthropic-api-key",
    maxRetries: 0,
    fetch: async (input, init) => {
      requests.push({
        url: input instanceof Request ? input.url : String(input),
        authorization: new Headers(init?.headers).get("authorization"),
        body: JSON.parse(await new Response(init?.body).text()),
      });
      // 本物の fetch と同じく、signal が切れたら失敗させる（SDK の時間の上限は signal を切って働く）
      return new Promise<Response>((resolve, reject) => {
        init?.signal?.addEventListener("abort", () =>
          reject(new DOMException("aborted", "AbortError")),
        );
        reply(init?.signal ?? undefined).then(resolve, reject);
      });
    },
  });
  return { client, requests };
};
