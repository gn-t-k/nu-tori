import { normalizeName } from "../normalize-name";
import type { SourceCell, SourcePage } from "../source-page";
import type { SourceLine } from "../to-source-lines";
import { toLabel } from "./to-label";

export type IndexedLine = SourceLine & {
  index: number;
  label: string;
  numbers: number[];
  hasNumberCell: boolean;
  textCellsOnPage: readonly SourceCell[];
};

export type LineIndex = {
  lines: IndexedLine[];
  linesByNumber: Map<number, IndexedLine[]>;
};

export const indexLines = (sourceLines: readonly SourceLine[]): LineIndex => {
  const textCells = new Map(
    [...new Set(sourceLines.map(({ page }) => page))].map((page) => [page, listTextCells(page)]),
  );
  const lines = sourceLines.map((line, index) => ({
    ...line,
    index,
    label: toLabel(line.text),
    numbers: readNumbers(line.text),
    hasNumberCell: line.cells.some(isNumberCell),
    textCellsOnPage: textCells.get(line.page) ?? [],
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

const listTextCells = ({ cells }: SourcePage): SourceCell[] =>
  cells
    .map((cell) => ({ ...cell, text: normalizeName(cell.text) }))
    .filter(({ text }) => !/^[\d,.円―\-●▲△○]*$/u.test(text))
    .toSorted((a, b) => a.y - b.y || a.x - b.x);

export const readNumbers = (text: string): number[] =>
  (withoutDigitSeparators(text).match(/(?<![-−][\d.]*)\d+(?:\.\d+)?/gu) ?? []).map(Number);

export const withoutDigitSeparators = (text: string): string =>
  text.normalize("NFKC").replaceAll(/(\d),(?=\d{3}(?!\d))/gu, "$1");

export const joinCells = (cells: readonly SourceCell[]): string =>
  cells.map(({ text }) => text).join(" ");

export const findNumberCells = (cells: readonly SourceCell[], number: number): SourceCell[] =>
  cells.filter((cell) => readPlainNumber(cell) === number);

export const isNumberCell = (cell: SourceCell): boolean => readPlainNumber(cell) !== undefined;

const readPlainNumber = ({ text }: SourceCell): number | undefined => {
  const written = /^(\d+(?:\.\d+)?)(?:\s*kcal)?$/iu.exec(withoutDigitSeparators(text).trim());
  return written === null ? undefined : Number(written[1]);
};
