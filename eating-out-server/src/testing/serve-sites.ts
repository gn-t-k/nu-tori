import { type MockInstance, vi } from "vitest";
import type { SourcePage } from "../domain/source-page";
import { type AiReply, type AiRequest, answerAsAi } from "./answer-as-ai";
import { createPdf } from "./create-pdf";

export type Site = Record<string, () => Response | Promise<Response>>;

export const serveSites = (
  sites: Site,
  think?: (request: AiRequest) => AiReply | Promise<AiReply>,
): MockInstance<typeof fetch> =>
  vi.spyOn(globalThis, "fetch").mockImplementation(async (input, init) => {
    const { href, hostname, pathname } = new URL(new Request(input).url);
    if (hostname === "api.anthropic.com" && think !== undefined) {
      return raceWithAbort(() => answerAsAi(init?.body, think), init?.signal);
    }
    const respond = sites[href];
    if (respond !== undefined) return raceWithAbort(respond, init?.signal);
    return pathname === "/robots.txt"
      ? new Response("", { status: 404 })
      : Promise.reject(new TypeError(`Network connection lost: ${href}`));
  });

export const listRequestedUrls = (spy: MockInstance<typeof fetch>): string[] =>
  spy.mock.calls.map(([input]) => new Request(input).url);

export const html = (body: string) => () =>
  new Response(body, { headers: { "Content-Type": "text/html; charset=utf-8" } });

export const pdf = (pages: readonly SourcePage[]) => () =>
  new Response(createPdf(pages), { headers: { "Content-Type": "application/pdf" } });

export const redirect = (location: string) => () =>
  new Response(null, { status: 302, headers: { Location: location } });

export const status = (code: number) => () => new Response("", { status: code });

export const nestedTooDeep = html("<div>".repeat(20_000));

const raceWithAbort = (
  respond: Site[string],
  signal: AbortSignal | null | undefined,
): Promise<Response> => {
  const aborted = new Promise<never>((_, reject) => {
    signal?.addEventListener("abort", () => reject(signal.reason));
  });
  return Promise.race([respond(), aborted]);
};
