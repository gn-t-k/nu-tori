import { R } from "@praha/byethrow";
import { removeDates } from "../src/domain/find-dates";
import type { SourcePage } from "../src/domain/source-page";
import { type SourceLine, toSourceLines } from "../src/domain/to-source-lines";
import { computeDigest } from "./compute-digest";

export type TextReading = { lines: SourceLine[]; text: string; contentHash: string };

export const composeTextReading = async (
  pages: readonly SourcePage[],
): R.ResultAsync<TextReading, { reason: "unreadable" }> => {
  const lines = toSourceLines(pages);
  const text = writeText(lines);
  const characterCount = countCharacters(text);
  const undecodedCount = text.split("\uFFFD").length - 1;
  return characterCount < minimumCharacters ||
    undecodedCount > characterCount * maximumUndecodedShare
    ? R.fail({ reason: "unreadable" })
    : R.succeed({ lines, text, contentHash: await computeContentHash(text) });
};

const writeText = (lines: readonly SourceLine[]): string =>
  [...Map.groupBy(lines, ({ page }) => page).values()]
    .map((sameLines) => sameLines.map(({ text }) => text).join("\n"))
    .join("\n\n");

const countCharacters = (text: string): number => text.replaceAll(/\s/gu, "").length;

const minimumCharacters = 50;
const maximumUndecodedShare = 0.01;

const computeContentHash = (text: string): Promise<string> =>
  computeDigest(new TextEncoder().encode(removeDates(text).replaceAll(/\s+/gu, " ")));
