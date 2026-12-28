import type { SourceCell } from "../source-page";
import type { IndexedLine } from "./index-lines";

export const listCellsAbove = (
  { textCellsOnPage }: IndexedLine,
  below: SourceCell,
  isInColumn: (above: SourceCell) => boolean,
): SourceCell[] =>
  textCellsOnPage.filter((cell) => cell.y < below.y - below.height * 0.5 && isInColumn(cell));

export const overlapsHorizontally = (a: SourceCell, b: SourceCell): boolean =>
  a.x < b.x + b.width && b.x < a.x + a.width;
