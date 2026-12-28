import type { MenuRow, NonEmpty } from "../menu-row";
import { isPlaced, type RowOnLine, type UnplacedRow } from "./place-rows";

export const findRunOnPage = <Placed extends RowOnLine>(
  placed: Placed,
  placements: readonly (Placed | UnplacedRow)[],
  isSame: (row: MenuRow) => boolean,
): NonEmpty<Placed> => {
  const position = placements.findIndex(({ row }) => row === placed.row);
  const continuesRun = (other: Placed | UnplacedRow): other is Placed =>
    isPlaced(other) && other.line.page === placed.line.page && isSame(other.row);
  const before = takeWhile(placements.slice(0, position).toReversed(), continuesRun);
  const after = takeWhile(placements.slice(position + 1), continuesRun);
  return [placed, ...before, ...after];
};

const takeWhile = <T, Kept extends T>(values: T[], keeps: (value: T) => value is Kept): Kept[] => {
  const end = values.findIndex((value) => !keeps(value));
  return values.slice(0, end === -1 ? undefined : end).filter(keeps);
};
