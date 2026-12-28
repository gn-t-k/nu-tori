import type { ErrorEvent } from "@sentry/cloudflare";
import type { MockInstance } from "vitest";

export type SentEvents = { text: string; events: ErrorEvent[] };

export const readSentEvents = async (spy: MockInstance<typeof fetch>): Promise<SentEvents> => {
  const envelopes = await Promise.all(
    spy.mock.calls
      .filter(([input]) => new Request(input).url.startsWith("https://sentry.invalid/"))
      .map(([, init]) => new Response(init?.body).text()),
  );
  return {
    text: envelopes.join("\n"),
    events: envelopes.map((envelope) => JSON.parse(envelope.split("\n")[2] ?? "")),
  };
};
