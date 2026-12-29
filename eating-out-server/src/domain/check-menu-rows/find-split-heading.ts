import type { SourceCell } from "../source-page";
import { columnGap } from "../to-source-lines";
import type { Heading, NumberCell } from "./create-column";
import type { HeadingWords } from "./heading-words";
import { isNumberCell, isValueWithUnit } from "./index-lines";
import { listCellsAbove, overlapsHorizontally } from "./list-cells-above";

export const findSplitHeading = (
  found: NumberCell,
  { isWholeName }: HeadingWords,
): Heading | undefined => {
  const pieces = listOwnPieces(found).slice(-maximumPieceCount);
  const joinFrom = (index: number): string =>
    pieces
      .slice(index)
      .map(({ text }) => text)
      .join("");
  const index = pieces.findIndex((_, position) => isWholeName(joinFrom(position)));
  const start = pieces[index];
  return start === undefined
    ? undefined
    : { start, text: joinFrom(index), textAbove: pieces[index - 1]?.text ?? "" };
};

const maximumPieceCount = 12;

const listOwnPieces = ({ line, cell }: NumberCell): SourceCell[] => {
  const otherValues = line.cells.filter(
    (other) => other !== cell && (isNumberCell(other) || isValueWithUnit(other)),
  );
  const isOverOwnValue = (piece: SourceCell): boolean =>
    overlapsHorizontally(piece, cell) &&
    otherValues.every((other) => measureOverlap(piece, other) <= measureOverlap(piece, cell));
  const reach = cell.height * searchedHeights;
  const wide = { ...cell, x: cell.x - reach, width: cell.width + reach * 2 };
  const piecesAbove = listCellsAbove(line, wide);
  const own = piecesAbove.filter(isOverOwnValue);
  for (const piece of piecesAbove) {
    const isOverValue = [cell, ...otherValues].some((value) => overlapsHorizontally(piece, value));
    if (!isOverValue && own.some((other) => isNextOnLine(piece, other))) own.push(piece);
  }
  return own.toSorted((a, b) => (isOnSameLine(a, b) ? a.x - b.x : a.y - b.y));
};

const searchedHeights = 4;

const measureOverlap = (a: SourceCell, b: SourceCell): number =>
  Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x);

const isOnSameLine = (a: SourceCell, b: SourceCell): boolean =>
  Math.abs(a.y - b.y) < Math.min(a.height, b.height) * 0.5;

const isNextOnLine = (a: SourceCell, b: SourceCell): boolean =>
  isOnSameLine(a, b) && -measureOverlap(a, b) <= a.height * columnGap;
