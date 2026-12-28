import { env } from "cloudflare:workers";
import { CloudflareClient, createTransport, type Event } from "@sentry/cloudflare";
import { describe, expect, test } from "vitest";
import { createSentryOptions } from "./create-sentry-options";

describe("Sentry に送る失敗のまとめ方", () => {
  test("開発用の失敗を、開発用だけの課題にまとめること", async () => {
    expect(await sendFailure("development")).toEqual([["{{ default }}", "development"]]);
  });

  test("本番の失敗を、本番だけの課題にまとめること", async () => {
    expect(await sendFailure("production")).toEqual([["{{ default }}", "production"]]);
  });
});

const sendFailure = async (
  environment: Env["SENTRY_ENVIRONMENT"],
): Promise<Event["fingerprint"][]> => {
  const sentEvents: Event[] = [];
  const client = new CloudflareClient({
    ...createSentryOptions({
      ...env,
      SENTRY_DSN: "https://key@sentry.invalid/1",
      SENTRY_ENVIRONMENT: environment,
    }),
    integrations: [],
    stackParser: () => [],
    transport: (options) =>
      createTransport(options, async ({ body }) => {
        const [, , event = ""] = (await new Response(body).text()).split("\n");
        sentEvents.push(JSON.parse(event));
        return { statusCode: 200 };
      }),
  });
  client.init();
  client.captureException(new Error("失敗"));
  await client.flush();
  return sentEvents.map(({ fingerprint }) => fingerprint);
};
