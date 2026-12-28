import type { ErrorEvent } from "@sentry/cloudflare";
import { describe, expect, test } from "vitest";
import { createSentryOptions } from "./create-sentry-options";

describe("Sentry に送る文", () => {
  test("例外の種類と、束ねたファイルの場所のほかを落とし、外食サーバーの環境ごとにまとめること", () => {
    expect(options.beforeSend(collected)).toEqual({
      type: undefined,
      event_id: "event",
      timestamp: 1,
      platform: "javascript",
      environment: "production",
      tags: { service: "eating-out" },
      fingerprint: ["{{ default }}", "production", "eating-out"],
      exception: {
        values: [
          {
            type: "TypeError",
            stacktrace: {
              frames: [
                { filename: "index.js", function: "readMenu", lineno: 1, colno: 2 },
                { filename: "index.js", function: "?", lineno: 3, colno: 4 },
              ],
            },
          },
          { type: "Error", stacktrace: { frames: [] } },
        ],
      },
    });
  });
});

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
