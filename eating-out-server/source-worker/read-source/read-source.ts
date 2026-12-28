import { R } from "@praha/byethrow";
import { removeDates } from "../../src/domain/find-dates";
import type { OfficialUrl } from "../../src/domain/parse-official-url";
import type { SourceFailure } from "../../src/domain/registration";
import type { SourcePage } from "../../src/domain/source-page";
import { type SourceLine, toSourceLines } from "../../src/domain/to-source-lines";
import { decodeHtml } from "../decode-html";
import { type FetchedSource, fetchSource, type SourceToRead } from "../fetch-source";
import { readHtmlPages } from "../read-html-pages";
import { readPdfPages } from "../read-pdf-pages";

export type SourceReading = {
  lines: SourceLine[];
  text: string;
  contentHash: string;
  finalUrl: OfficialUrl;
  passedHosts: string[];
};

export type SourceFingerprint = Pick<SourceReading, "contentHash" | "passedHosts">;

export const readSource = (source: SourceToRead): R.ResultAsync<SourceReading, SourceFailure> =>
  R.pipe(
    fetchSource(source),
    R.andThen((fetched) =>
      R.pipe(
        readPages(fetched),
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
  const characterCount = countCharacters(text);
  const undecodedCount = text.split("\uFFFD").length - 1;
  return characterCount < minimumCharacters ||
    undecodedCount > characterCount * maximumUndecodedShare
    ? R.fail({ reason: "unreadable" })
    : R.succeed({
        lines,
        text,
        contentHash: await computeContentHash(text),
        finalUrl,
        passedHosts,
      });
};

const readPages = ({
  body,
  contentType,
}: FetchedSource): R.ResultMaybeAsync<SourcePage[], SourceFailure> => {
  if (isPdf(body)) return readPdfPages(body);
  return contentType.toLowerCase().includes("html")
    ? readHtmlPages(decodeHtml(body, contentType))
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
const maximumUndecodedShare = 0.01;

const computeContentHash = async (text: string): Promise<string> => {
  const undated = removeDates(text).replaceAll(/\s+/gu, " ");
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(undated));
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
};
