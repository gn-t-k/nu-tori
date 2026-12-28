import { normalizeName } from "../normalize-name";
import type { SourceCell, SourcePage } from "../source-page";

export const listCellsAbove = (
  page: SourcePage,
  below: SourceCell,
  isInColumn: (above: SourceCell) => boolean,
): SourceCell[] =>
  page.cells
    .filter((cell) => cell.y < below.y - below.height * 0.5 && isInColumn(cell))
    .toSorted((a, b) => a.y - b.y || a.x - b.x)
    .map((cell) => ({ ...cell, text: normalizeName(cell.text) }))
    .filter(({ text }) => !/^[\d,.円―\-●▲△○]*$/u.test(text));

export const overlapsHorizontally = (a: SourceCell, b: SourceCell): boolean =>
  a.x < b.x + b.width && b.x < a.x + a.width;
