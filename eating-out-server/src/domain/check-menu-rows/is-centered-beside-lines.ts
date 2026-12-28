import type { NonEmpty } from "../menu-row";
import type { SourceCell } from "../source-page";
import { measureRun } from "./measure-run";
import type { PlacedRow } from "./place-rows";
import { toLabel, toLabelParts } from "./to-label";

export const isCenteredBesideLines = (
  text: string,
  [first, ...rest]: NonEmpty<PlacedRow>,
): boolean => {
  const label = toLabelParts(text).join("");
  const { middle, pitch, isBeside } = measureRun([first.line, ...rest.map(({ line }) => line)]);
  const numbersStart = Math.min(...[first, ...rest].map(findNumbersStart));
  const fragments = first.line.page.cells
    .filter((cell) => cell.x < numbersStart && isBeside(cell))
    .filter((cell) => isFragmentOf(cell, label));
  const [whole] = fragments
    .filter((cell) => toLabelParts(cell.text).join("") === label)
    .toSorted((a, b) => Math.abs(a.y - middle) - Math.abs(b.y - middle));
  const written = whole === undefined ? fragments : [whole];
  const writtenLength = written.reduce(
    (length, { text: part }) => length + toLabel(part).length,
    0,
  );
  if (writtenLength < label.length * minimumWrittenShare) return false;
  const ys = written.map(({ y }) => y);
  return (
    Math.abs((Math.min(...ys) + Math.max(...ys)) / 2 - middle) <= pitch * toleratedOffsetInPitches
  );
};

const minimumWrittenShare = 0.8;
const toleratedOffsetInPitches = 0.4;

const findNumbersStart = ({ cells }: PlacedRow): number =>
  cells.find(({ text }) => /^[\d,.]+$/u.test(text.normalize("NFKC").trim()))?.x ?? Infinity;

const isFragmentOf = (cell: SourceCell, label: string): boolean => {
  const parts = toLabelParts(cell.text);
  const minimumLength = label.length > 3 ? 2 : 1;
  return parts.join("").length >= minimumLength && parts.every((part) => label.includes(part));
};
