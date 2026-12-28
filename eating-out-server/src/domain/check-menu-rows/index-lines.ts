import type { SourceLine } from "../to-source-lines";
import { toLabel } from "./to-label";

export type IndexedLine = SourceLine & { index: number; label: string; numbers: number[] };

export type LineIndex = {
  lines: IndexedLine[];
  linesByNumber: Map<number, IndexedLine[]>;
};

export const indexLines = (sourceLines: readonly SourceLine[]): LineIndex => {
  const lines = sourceLines.map((line, index) => ({
    ...line,
    index,
    label: toLabel(line.text),
    numbers: readNumbers(line.text),
  }));
  const linesByNumber = new Map<number, IndexedLine[]>();
  for (const line of lines) {
    for (const number of new Set(line.numbers)) {
      const found = linesByNumber.get(number);
      if (found === undefined) linesByNumber.set(number, [line]);
      else found.push(line);
    }
  }
  return { lines, linesByNumber };
};

const readNumbers = (text: string): number[] =>
  (withoutDigitSeparators(text).match(/(?<![-−][\d.]*)\d+(?:\.\d+)?/gu) ?? []).map(Number);

export const withoutDigitSeparators = (text: string): string =>
  text.normalize("NFKC").replaceAll(/(\d),(?=\d{3}(?!\d))/gu, "$1");
