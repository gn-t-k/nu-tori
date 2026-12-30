import type { ErrorEvent } from "@sentry/cloudflare";
import { describe, expect, test } from "vitest";
import { createSentryOptions } from "./create-sentry-options";

describe("Sentry に送る文", () => {
  test("例外の文の途中と終わりに、呼び出しの場所の形の行があっても送らないこと", () => {
    const message = `${placeInMessage}\n読めない\n${placeInMessage}`;
    const originalException = createError(message);
    const sent = options.beforeSend(collected, { originalException });
    expect(JSON.stringify(sent)).not.toMatch(/sample/iu);
    expect(sent?.exception?.values?.[0]?.stacktrace?.frames).toEqual(realFrames);
  });

  test("例外の文が、場所を書き出したあとで変わっていたら、場所を送らないこと", () => {
    const originalException = createError(placeInMessage);
    originalException.message = "別の文";
    const sent = options.beforeSend(collected, { originalException });
    expect(sent?.exception?.values?.[0]?.stacktrace?.frames).toEqual([]);
  });

  test("例外の種類と、束ねたファイルの場所のほかを落とし、外食サーバーの環境ごとにまとめること", () => {
    const sent = options.beforeSend(collected, { originalException: createError("見本食堂") });
    expect(sent).toEqual({
      type: undefined,
      event_id: "event",
      timestamp: 1,
      platform: "javascript",
      environment: "production",
      tags: { service: "eating-out" },
      fingerprint: ["{{ default }}", "production", "eating-out"],
      exception: {
        values: [
          { type: "TypeError", stacktrace: { frames: realFrames } },
          { type: "Error", stacktrace: { frames: realFrames } },
        ],
      },
    });
  });
});

const placeInMessage = "    at SampleShop (www.sample.example/menu/list.js:1:2)";
const createError = (message: string) =>
  Object.assign(new TypeError(message), {
    stack: [
      `TypeError: ${message}`,
      "    at readMenu (index.js:1:2)",
      "    at async Promise.all (index 0)",
      "    at async 見本食堂 (file:///app/index.js:3:4)",
      "    at https://sample.example/menu.js:5:6",
    ].join("\n"),
  });
const realFrames = [
  { filename: "/app/index.js", function: "?", lineno: 3, colno: 4 },
  { filename: "index.js", function: "readMenu", lineno: 1, colno: 2 },
];
const options = createSentryOptions({ SENTRY_ENVIRONMENT: "production" });
const collected: ErrorEvent = {
  type: undefined,
  event_id: "event",
  timestamp: 1,
  platform: "javascript",
  message: "見本食堂",
  transaction: "見本食堂",
  server_name: "sample.example",
  request: { url: "https://sample.example/", data: "見本食堂" },
  user: { id: "見本食堂" },
  extra: { shop: "見本食堂" },
  contexts: { shop: { name: "見本食堂" } },
  tags: { shop: "見本食堂" },
  breadcrumbs: [{ message: "見本食堂" }],
  exception: {
    values: [
      {
        type: "TypeError",
        value: "見本食堂 を読めない",
        module: "見本食堂",
        mechanism: { type: "generic", handled: false, data: { shop: "見本食堂" } },
        stacktrace: {
          frames: [
            { filename: "https://sample.example/menu.js", function: "readMenu" },
            {
              filename: "index.js",
              function: "readMenu",
              lineno: 1,
              colno: 2,
              vars: { shop: "見本食堂" },
              context_line: "見本食堂",
            },
            { filename: "index.js", function: "見本食堂", lineno: 3, colno: 4 },
          ],
        },
      },
      { type: "見本食堂", value: "700" },
    ],
  },
};
