import type { SourceCell } from "../source-page";
import { columnGap, type SourceLine } from "../to-source-lines";
import { removeUnitAtEnd } from "./heading-words";
import { overlapsHorizontally } from "./list-cells-above";
import { toLabel } from "./to-label";

export const findVitaminHeadings = (lines: readonly SourceLine[]): SourceCell[] => {
  const groups = lines.flatMap((line) =>
    line.cells.filter(isGroupHeading).map((cell) => ({ line, cell })),
  );
  return lines.flatMap((line) => {
    const groupsAbove = groups.filter(
      ({ cell }) => cell.y < line.y && line.y - cell.y <= line.height * maximumHeightsBelowGroup,
    );
    const cells = joinNumbers(line.cells);
    return cells.flatMap((cell) => {
      if (isWholeName(cell)) return [cell];
      return isLetter(cell) && groupsAbove.some((group) => isInGroup(cell, cells, group))
        ? [{ ...cell, text: `${groupName}${cell.text}` }]
        : [];
    });
  });
};

export const replaceCovered = (
  cells: readonly SourceCell[],
  headings: readonly SourceCell[],
): SourceCell[] => {
  const covering = headings.filter((heading) => cells.some((cell) => isCovered(cell, heading)));
  return covering.length === 0
    ? [...cells]
    : [
        ...cells.filter((cell) => !covering.some((heading) => isCovered(cell, heading))),
        ...covering,
      ].toSorted((a, b) => a.x - b.x);
};

type GroupHeading = { line: SourceLine; cell: SourceCell };

const groupName = "ビタミン";
const maximumHeightsBelowGroup = 3;

const readName = ({ text }: SourceCell): string => removeUnitAtEnd(toLabel(text));

const isGroupHeading = ({ text }: SourceCell): boolean => toLabel(text) === groupName;
const isWholeName = (cell: SourceCell): boolean =>
  readName(cell).startsWith(groupName) && letter.test(readName(cell).slice(groupName.length));
const isLetter = (cell: SourceCell): boolean => letter.test(readName(cell));
const letter = /^(?:[acdek]|b\d*)$/u;

const isContinued = (cell: SourceCell, next: SourceCell | undefined): next is SourceCell =>
  next !== undefined &&
  /^(?:ビタミン)?b$/u.test(toLabel(cell.text)) &&
  /^\d+$/u.test(toLabel(next.text)) &&
  next.x - (cell.x + cell.width) <= cell.height * columnGap;

const joinNumbers = (cells: readonly SourceCell[]): readonly SourceCell[] => {
  const joined = cells.flatMap((cell, index) => {
    const before = cells[index - 1];
    if (before !== undefined && isContinued(before, cell)) return [];
    const next = cells[index + 1];
    return isContinued(cell, next)
      ? [{ ...cell, text: cell.text + next.text, width: next.x + next.width - cell.x }]
      : [cell];
  });
  return joined.some(isNumber) ? cells : joined;
};

const isNumber = ({ text }: SourceCell): boolean => /^[\d.,]+(?:kcal)?$/u.test(toLabel(text));

const isInGroup = (
  own: SourceCell,
  cells: readonly SourceCell[],
  { line, cell: group }: GroupHeading,
): boolean =>
  overlapsHorizontally(own, group) ||
  cells.some((other) => {
    if (!isLetter(other)) return false;
    const x = Math.min(own.x, other.x);
    const span = { x, width: Math.max(own.x + own.width, other.x + other.width) - x };
    return (
      Math.abs(middleOf(span) - middleOf(group)) < own.height &&
      line.cells.every((beside) => beside === group || !overlapsHorizontally(beside, span))
    );
  });

const middleOf = ({ x, width }: Pick<SourceCell, "x" | "width">): number => x + width / 2;

const isCovered = (cell: SourceCell, heading: SourceCell): boolean =>
  Math.abs(cell.y - heading.y) < Math.min(cell.height, heading.height) * 0.5 &&
  heading.x <= middleOf(cell) &&
  middleOf(cell) <= heading.x + heading.width;
