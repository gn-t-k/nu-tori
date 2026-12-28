import type { SourceCell } from "../source-page";
import type { IndexedLine } from "./index-lines";

export const listCellsAbove = (
  { listTextCellsNearColumn }: IndexedLine,
  below: SourceCell,
  isInColumn: (above: SourceCell) => boolean = (above) => overlapsHorizontally(above, below),
): SourceCell[] =>
  listTextCellsNearColumn(below).filter(
    (cell) => cell.y < below.y - below.height * 0.5 && isInColumn(cell),
  );

export const overlapsHorizontally = (a: SourceCell, b: SourceCell): boolean =>
  a.x < b.x + b.width && b.x < a.x + a.width;
