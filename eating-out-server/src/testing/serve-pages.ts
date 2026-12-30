import { env } from "cloudflare:test";
import { type MockInstance, vi } from "vitest";
import type { OpenedPage, PageLink, PagesToOpen } from "../../source-worker/opened-page";
import type { SourceFailure } from "../domain/registration";
import { toSourceLines } from "../domain/to-source-lines";
import { readHtml } from "../domain/check-menu-rows/testing/check-table";

export type ServedPage =
  | { html: string; links?: PageLink["url"][]; passedHosts?: string[] }
  | { image: string }
  | { failure: SourceFailure };

export type ServedPages = Record<string, ServedPage | (() => Promise<ServedPage>)>;

type PageOpener = { openPages: (request: PagesToOpen) => Promise<OpenedPage[]> };

// テストの中ではブラウザを動かせないので、開いたあとのページを偽物で返す
export const servePages = (pages: ServedPages): MockInstance<PageOpener["openPages"]> => {
  const opener: PageOpener = env.SOURCE_READER;
  return vi
    .spyOn(opener, "openPages")
    .mockImplementation(({ urls }) =>
      Promise.all(urls.map((url) => open(url, pages[url] ?? missing))),
    );
};

export const statusFailure = (status: number): SourceFailure => ({
  reason: "source_error",
  cause: { type: "status", status },
});

const missing: ServedPage = { failure: statusFailure(404) };

const open = async (url: string, served: NonNullable<ServedPages[string]>): Promise<OpenedPage> => {
  const page = typeof served === "function" ? await served() : served;
  if ("failure" in page) return { url, result: "failed", failure: page.failure };
  const opened = { url, result: "opened", title: "見本食堂" } as const;
  if ("image" in page) {
    return {
      ...opened,
      passedHosts: [],
      contentHash: page.image,
      content: {
        kind: "image",
        mediaType: "image/png",
        bytes: new TextEncoder().encode(page.image),
        pageCount: 1,
        linesByPage: [],
      },
    };
  }
  const { html, links = [], passedHosts = [] } = page;
  return {
    ...opened,
    passedHosts,
    contentHash: html,
    content: {
      kind: "html",
      lines: toSourceLines(readHtml(html)),
      links: links.map((link) => ({ text: "見本", url: link })),
    },
  };
};
