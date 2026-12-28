import { R } from "@praha/byethrow";
import { removeDates } from "../../domain/find-dates";
import type { OfficialUrl } from "../../domain/parse-official-url";
import type { SourceFailure, SourceRequest } from "../../domain/registration";
import type { SourcePage } from "../../domain/source-page";
import { type SourceLine, toSourceLines } from "../../domain/to-source-lines";
import { decodeHtml } from "../decode-html";
import { type FetchedSource, fetchSource } from "../fetch-source";
import { readHtmlPages } from "../read-html-pages";

export type SourceReading = {
  lines: SourceLine[];
  text: string;
  contentHash: string;
  finalUrl: OfficialUrl;
  passedHosts: string[];
};

export const readSource = (
  request: Pick<SourceRequest, "url" | "domains">,
  isHostStopped: (host: string) => boolean,
  pdfReader: Env["PDF_READER"],
): R.ResultAsync<SourceReading, SourceFailure> =>
  R.pipe(
    fetchSource(request, isHostStopped),
    R.andThen((fetched) =>
      R.pipe(
        readPages(fetched, pdfReader),
        R.andThen((pages) => composeReading(pages, fetched)),
      ),
    ),
  );

const composeReading = async (
  pages: readonly SourcePage[],
  { url: finalUrl, passedHosts }: FetchedSource,
): R.ResultAsync<SourceReading, SourceFailure> => {
  const lines = toSourceLines(pages);
  const text = writeText(lines);
  return countCharacters(text) < minimumCharacters
    ? R.fail({ reason: "unreadable" })
    : R.succeed({
        lines,
        text,
        contentHash: await computeContentHash(text),
        finalUrl,
        passedHosts,
      });
};

const readPages = async (
  { body, contentType }: FetchedSource,
  pdfReader: Env["PDF_READER"],
): R.ResultAsync<SourcePage[], SourceFailure> => {
  if (isPdf(body)) {
    return pdfReader.readPages(body).then(
      (reading) =>
        reading.result === "read" ? R.succeed(reading.pages) : R.fail({ reason: "unreadable" }),
      (error: unknown) => {
        console.error("PDF を文字にする Worker が失敗した", error);
        return R.fail({ reason: "source_error", cause: { type: "pdf_reader" } });
      },
    );
  }
  return contentType.toLowerCase().includes("html")
    ? R.succeed(readHtmlPages(decodeHtml(body, contentType)))
    : R.fail({ reason: "unreadable" });
};

const isPdf = (body: Uint8Array): boolean =>
  new TextDecoder("latin1").decode(body.subarray(0, 1024)).includes("%PDF");

const writeText = (lines: readonly SourceLine[]): string =>
  [...Map.groupBy(lines, ({ page }) => page).values()]
    .map((sameLines) => sameLines.map(({ text }) => text).join("\n"))
    .join("\n\n");

const countCharacters = (text: string): number => text.replaceAll(/\s/gu, "").length;

const minimumCharacters = 50;

const computeContentHash = async (text: string): Promise<string> => {
  const undated = removeDates(text).replaceAll(/\s+/gu, " ");
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(undated));
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
};
