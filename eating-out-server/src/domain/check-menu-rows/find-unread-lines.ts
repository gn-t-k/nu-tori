import type { SourceCell } from "../source-page";
import type { Column } from "./create-column";
import {
  findNumberCells,
  type IndexedLine,
  isNumberCell,
  joinCells,
  readNumbers,
} from "./index-lines";
import { listCellsAbove, overlapsHorizontally } from "./list-cells-above";
import { hasRowNumbers, isPlaced, type RowPlacement } from "./place-rows";
import { toLabel } from "./to-label";

export type UnreadLines = { count: number; readCount: number; examples: string[] };

export const findUnreadLines = (
  lines: readonly IndexedLine[],
  placements: readonly RowPlacement[],
  energyColumn: Column,
): UnreadLines | null => {
  const placed = placements.filter(isPlaced);
  const rowsByLine = Map.groupBy(placed, ({ line }) => line);
  const rowsByEnergy = Map.groupBy(placed, ({ row }) => row.kcal);
  const pagesWithRows = new Set(placed.map(({ line }) => line.page));

  const isEnergyCell = (line: IndexedLine, cell: SourceCell): boolean => {
    if (!isNumberCell(cell)) return false;
    if (/kcal/iu.test(cell.text.normalize("NFKC"))) return true;
    const headed = energyColumn.findHeadedCell({ line, cell });
    return (
      headed !== undefined &&
      (headed.line.page === line.page ||
        pagesWithRows.has(line.page) ||
        listCellsAbove(line, cell, (above) => overlapsHorizontally(above, cell)).length === 0)
    );
  };

  const isRead = (line: IndexedLine, cells: readonly SourceCell[]): boolean => {
    const label = toLabel(joinCells(cells));
    const numbers = readNumbers(joinCells(cells));
    return (
      (rowsByLine.get(line) ?? []).some(({ row }) => findNumberCells(cells, row.kcal).length > 0) ||
      numbers
        .flatMap((number) => rowsByEnergy.get(number) ?? [])
        .some(
          ({ row }) =>
            hasRowNumbers(numbers, row) && (label.includes(toLabel(row.name)) || !kana.test(label)),
        )
    );
  };

  const entries = lines.flatMap((line) =>
    splitIntoEntries(line, (cell) => isEnergyCell(line, cell)).map((cells) => ({
      text: joinCells(cells),
      isRead: isRead(line, cells),
    })),
  );
  if (entries.length === 0) return null;
  const unread = entries.filter((entry) => !entry.isRead && !summaryWord.test(entry.text));
  const misreadCount = Math.min(placements.length - placed.length, unread.length);
  const count = unread.length - misreadCount;
  return {
    count,
    readCount: entries.filter((entry) => entry.isRead).length + misreadCount,
    examples: (count === 0 ? [] : unread).slice(0, maximumExamples).map(({ text }) => text),
  };
};

// 同じ表の外国語の写しは、品名が違っても、読んだ行と同じ値が並ぶ
const kana = /[\p{Script=Hiragana}\p{Script=Katakana}]/u;

const maximumExamples = 10;
const summaryWord = /合計|総計|小計|平均|目安|基準|推奨|必要量|摂取量/u;

const splitIntoEntries = (
  { cells }: IndexedLine,
  isEnergyCell: (cell: SourceCell) => boolean,
): SourceCell[][] => {
  const energyCells = new Set(cells.filter(isEnergyCell));
  const entries: SourceCell[][] = [[]];
  for (const cell of cells) {
    const entry = entries.at(-1) ?? [];
    if (isWord(cell) && entry.some((before) => energyCells.has(before))) entries.push([cell]);
    else entry.push(cell);
  }
  return entries.filter(
    (entry) =>
      entry.some((cell) => energyCells.has(cell)) && (entry.length > 1 || isWord(entry[0])),
  );
};

const isWord = (cell: SourceCell | undefined): boolean =>
  cell !== undefined && !isNumberCell(cell) && /\p{L}{2}/u.test(toLabel(cell.text));
