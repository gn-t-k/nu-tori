import type { SourceCell } from "../source-page";
import type { NonEmpty } from "../menu-row";
import type { IndexedLine } from "./index-lines";
import { toLabel, toLabelParts } from "./to-label";

export const isCenteredBesideLines = (text: string, lines: NonEmpty<IndexedLine>): boolean => {
  const label = toLabelParts(text).join("");
  const top = Math.min(...lines.map(({ y }) => y));
  const bottom = Math.max(...lines.map(({ y }) => y));
  const middle = (top + bottom) / 2;
  const pitch =
    lines.length > 1 ? (bottom - top) / (lines.length - 1) : lines[0].height * singleLinePitch;
  const numbersStart = Math.min(...lines.map(findNumbersStart));
  const fragments = lines[0].page.cells
    .filter(({ x, y }) => x < numbersStart && y > top - pitch * 0.9 && y < bottom + pitch * 0.9)
    .filter((cell) => isFragmentOf(cell, label));
  const [whole] = fragments
    .filter((cell) => toLabelParts(cell.text).join("") === label)
    .toSorted((a, b) => Math.abs(a.y - middle) - Math.abs(b.y - middle));
  const written = whole === undefined ? fragments : [whole];
  const writtenLength = written.reduce(
    (length, { text: part }) => length + toLabel(part).length,
    0,
  );
  if (writtenLength < label.length * 0.8) return false;
  const ys = written.map(({ y }) => y);
  return Math.abs((Math.min(...ys) + Math.max(...ys)) / 2 - middle) <= pitch * 0.4;
};

const singleLinePitch = 1.6;

const findNumbersStart = ({ cells }: IndexedLine): number =>
  cells.find(({ text }) => /^[\d,.]+$/u.test(text.normalize("NFKC").trim()))?.x ?? Infinity;

const isFragmentOf = (cell: SourceCell, label: string): boolean => {
  const parts = toLabelParts(cell.text);
  const minimumLength = label.length > 3 ? 2 : 1;
  return parts.join("").length >= minimumLength && parts.every((part) => label.includes(part));
};
