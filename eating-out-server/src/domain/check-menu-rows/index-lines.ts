import { normalizeName } from "../normalize-name";
import { normalizeUnits } from "../normalize-units";
import type { SourceCell } from "../source-page";
import type { SourceLine } from "../to-source-lines";
import { findVitaminHeadings, replaceCovered } from "./find-vitamin-headings";
import { isNutrientName, spellOutNutrient } from "./heading-words";
import { toLabel } from "./to-label";

export type IndexedLine = SourceLine & {
  index: number;
  label: string;
  numbers: number[];
  hasNumberCell: boolean;
  textCellsOnPage: readonly SourceCell[];
  listTextCellsNearColumn: (cell: SourceCell) => readonly SourceCell[];
};

export type LineIndex = {
  lines: IndexedLine[];
  linesByNumber: Map<number, IndexedLine[]>;
};

export const indexLines = (sourceLines: readonly SourceLine[]): LineIndex => {
  const lines = [...Map.groupBy(sourceLines, ({ page }) => page)]
    .flatMap(([page, writtenLines]) => {
      const vitaminHeadings = findVitaminHeadings(writtenLines);
      const pageLines = writtenLines.map((line) => ({
        ...line,
        cells: replaceCovered(line.cells, vitaminHeadings),
      }));
      const textCellsOnPage = listTextCells(replaceCovered(page.cells, vitaminHeadings), pageLines);
      const listTextCellsNearColumn = createColumnFinder(textCellsOnPage);
      return pageLines.map((line) => ({ ...line, textCellsOnPage, listTextCellsNearColumn }));
    })
    .map((line, index) => ({
      ...line,
      index,
      label: toLabel(line.text),
      numbers: readNumbers(line.text),
      hasNumberCell: line.cells.some(isNumberCell),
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

const createColumnFinder = (
  cells: readonly SourceCell[],
): IndexedLine["listTextCellsNearColumn"] => {
  const known = new Map<string, SourceCell[]>();
  return ({ x, width, height }) => {
    const key = `${x} ${width} ${height}`;
    const found =
      known.get(key) ??
      cells.filter((cell) => cell.x < x + width + height && x - height < cell.x + cell.width);
    known.set(key, found);
    return found;
  };
};

const listTextCells = (
  cells: readonly SourceCell[],
  lines: readonly SourceLine[],
): SourceCell[] => {
  const values = new Set(
    lines
      .filter((line) => line.cells.some(isNumberCell))
      .flatMap((line) => line.cells.filter(isValueWithUnit)),
  );
  return spellOutHeadings(
    cells
      .filter((cell) => !values.has(cell))
      .map((cell) => ({ ...cell, text: normalizeName(normalizeUnits(cell.text)) }))
      .filter(({ text }) => !/^[\d,.円―\-●▲△○]*$|\dkcal/u.test(text))
      .toSorted((a, b) => a.y - b.y || a.x - b.x),
  );
};

export const isValueCell = (cell: SourceCell): boolean =>
  isNumberCell(cell) || isValueWithUnit(cell);

const isValueWithUnit = ({ text }: SourceCell): boolean =>
  /^[\d,.]+\s*(?:m?g|μg|ml|%)$/iu.test(normalizeUnits(text).trim());

// 「たれ・塩」のような味の見出しと分けるため、同じ行にほかの栄養の見出しがあるときだけ、略した名前を直す
const spellOutHeadings = (cells: readonly SourceCell[]): SourceCell[] => {
  const spelled = cells.map((cell) => ({ ...cell, text: spellOutNutrient(cell.text) }));
  return cells.map((cell, index) => {
    const full = spelled[index] ?? cell;
    const isBesideNutrient = (): boolean =>
      spelled.some(
        ({ text, y }) =>
          text !== full.text &&
          !text.startsWith("ビタミン") &&
          Math.abs(y - cell.y) < cell.height &&
          isNutrientName(text),
      );
    return full.text !== cell.text && isBesideNutrient() ? full : cell;
  });
};

export const readNumbers = (text: string): number[] =>
  (withoutDigitSeparators(text).match(/(?<![-−][\d.]*)\d+(?:\.\d+)?/gu) ?? []).map(Number);

export const withoutDigitSeparators = (text: string): string =>
  normalizeUnits(text).replaceAll(/(\d),(?=\d{3}(?!\d))/gu, "$1");

export const joinCells = (cells: readonly SourceCell[]): string =>
  cells.map(({ text }) => text).join(" ");

export const findNumberCells = (cells: readonly SourceCell[], number: number): SourceCell[] =>
  cells.filter((cell) => readPlainNumber(cell) === number);

export const hasKcalUnit = (cell: SourceCell): boolean =>
  isNumberCell(cell) && /kcal/iu.test(normalizeUnits(cell.text));

export const isDash = ({ text }: Pick<SourceCell, "text">): boolean =>
  /^[-−‐–—―ー]+$/u.test(text.trim());

export const isNumberCell = (cell: SourceCell): boolean => readPlainNumber(cell) !== undefined;

const readPlainNumber = ({ text }: SourceCell): number | undefined => {
  const written = /^(\d+(?:\.\d+)?)(?:\s*kcal)?$/iu.exec(withoutDigitSeparators(text).trim());
  return written === null ? undefined : Number(written[1]);
};
