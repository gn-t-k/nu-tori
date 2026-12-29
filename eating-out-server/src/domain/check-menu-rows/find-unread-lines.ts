import type { SourceCell } from "../source-page";
import { normalizePortion } from "./create-portion-reader";
import {
  findNumberCells,
  hasKcalUnit,
  type IndexedLine,
  isNumberCell,
  joinCells,
  readNumbers,
} from "./index-lines";
import { listCellsAbove } from "./list-cells-above";
import { countAmounts, isPlaced } from "./place-rows";
import type { PlacedTable } from "./placed-table";
import { splitIntoItems } from "./split-into-items";
import { toLabel } from "./to-label";

export type UnreadLines = { count: number; readCount: number; examples: string[] };

export const findUnreadLines = (
  lines: readonly IndexedLine[],
  { placements, columns, readPortion, matchesRow }: PlacedTable,
): UnreadLines | null => {
  const placed = placements.filter(isPlaced);
  const rowsByLine = Map.groupBy(placed, ({ line }) => line);
  const rowsByEnergy = Map.groupBy(placed, ({ row }) => row.kcal);
  const pagesWithRows = new Set(placed.map(({ line }) => line.page));

  const isEnergyCell = (line: IndexedLine, cell: SourceCell): boolean => {
    if (!isNumberCell(cell)) return false;
    if (hasKcalUnit(cell)) return true;
    const headed = columns.kcal.findHeadedCell({ line, cell });
    return (
      headed !== undefined &&
      (headed.line.page === line.page ||
        pagesWithRows.has(line.page) ||
        listCellsAbove(line, cell).length === 0)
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
            matchesRow(row, { line, numbers }) &&
            (label.includes(toLabel(row.name)) ||
              (!kana.test(label) &&
                (countAmounts(row) >= minimumCopiedAmounts || !pagesWithRows.has(line.page)))),
        )
    );
  };

  const readPer100 = (line: IndexedLine, cells: readonly SourceCell[]): string | undefined => {
    const amounts = cells.map((cell) => {
      const headed = columns.kcal.findHeadedCell({ line, cell });
      const portion = headed && readPortion(headed);
      return portion?.kind === "per" ? portion.amount : undefined;
    });
    return amounts.includes(undefined) ? undefined : amounts[0];
  };

  const entries = lines.flatMap((line) => {
    const energyCells = line.cells.filter((cell) => isEnergyCell(line, cell));
    return splitIntoItems(line.cells, energyCells, ([cell]) => isWord(cell)).flatMap((cells) => {
      const energies = cells.filter((cell) => energyCells.includes(cell));
      if (energies.length === 0 || (cells.length === 1 && !isWord(cells[0]))) return [];
      return [{ line, cells, text: joinCells(cells), per100: readPer100(line, energies) }];
    });
  });
  if (entries.length === 0) return null;
  const writesPer100 = entries.some(
    ({ line, per100 }) =>
      per100 !== undefined &&
      (rowsByLine.get(line) ?? []).some(({ row }) =>
        normalizePortion(row.size ?? "").includes(per100),
      ),
  );
  const { read = [], unread = [] } = Object.groupBy(
    entries.filter(({ per100 }) => writesPer100 || per100 === undefined),
    ({ line, cells }) => (isRead(line, cells) ? "read" : "unread"),
  );
  const missing = unread.filter(({ text }) => !summaryWord.test(text));
  return {
    count: missing.length,
    readCount: read.length,
    examples: missing.slice(0, maximumExamples).map(({ text }) => text),
  };
};

// 同じ表の外国語の写しは、品名が違っても、読んだ行と同じ値が並ぶ
const kana = /[\p{Script=Hiragana}\p{Script=Katakana}]/u;
const minimumCopiedAmounts = 3;

const maximumExamples = 10;
const summaryWord = /合計|総計|小計|平均|目安|基準|推奨|必要量|摂取量/u;

const isWord = (cell: SourceCell | undefined): boolean =>
  cell !== undefined && !isNumberCell(cell) && /\p{L}{2}/u.test(toLabel(cell.text));
