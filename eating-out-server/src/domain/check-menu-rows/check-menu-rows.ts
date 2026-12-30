import { findDates } from "../find-dates";
import type { MenuItem } from "../menu";
import type { MenuRow, NonEmpty } from "../menu-row";
import { toDayInJapan } from "../to-day-in-japan";
import type { SourceLine } from "../to-source-lines";
import { assignOwnCells } from "./assign-own-cells";
import { type Column, createColumn } from "./create-column";
import { compareEnergy } from "./compare-energy";
import { createLabelMatcher } from "./create-label-matcher";
import { createOwnerFinder } from "./create-owner-finder";
import { createPortionReader, isNotePer100 } from "./create-portion-reader";
import { createRowMatcher } from "./create-row-matcher";
import { createTextFinder } from "./create-text-finder";
import { findUnreadLines, type UnreadLine, type UnreadLines } from "./find-unread-lines";
import {
  hasKcalUnit,
  isDash,
  indexLines,
  isNumberCell,
  isValueCell,
  type LineIndex,
  readNumbers,
} from "./index-lines";
import { groupIntoItems, toSizeKey } from "./group-into-items";
import { isRowOfReadableText } from "./is-row-of-readable-text";
import { lineRules } from "./line-rules";
import { headingWords, type HeadingWords, toHeadingWords } from "./heading-words";
import { isPlaced, placeRows, type RowPlacement } from "./place-rows";
import type { PlacedTable } from "./placed-table";
import {
  type JudgedRow,
  reasonsOfRememberedRows,
  type RowRejectionReason,
} from "./row-rejection-reason";
import { toLabel } from "./to-label";

export type RejectedRow = Pick<MenuRow, "name" | "size"> & { reason: RowRejectionReason };

export type RememberedRow = RejectedRow & { reason: (typeof reasonsOfRememberedRows)[number] };

export const isRememberedRow = (row: RejectedRow): row is RememberedRow =>
  reasonsOfRememberedRows.some((reason) => reason === row.reason);

export type TableRejection =
  | { reason: "outdated"; latestDate: string }
  | { reason: "too_many_rejected_rows"; rejectedCount: number; rowCount: number }
  | { reason: "too_many_unread_rows"; unreadCount: number; rowCount: number }
  | { reason: "too_many_partly_read_rows"; partlyReadCount: number; rowCount: number }
  | { reason: "energy_mismatch"; mismatchedCount: number; rowCount: number };

// unreadRows が null なのは、kcal の列が分からず、書き漏らしを数えられなかったとき
export type CheckReport = {
  rejectedRows: RejectedRow[];
  unreadRows: { count: number; examples: string[] } | null;
  tableDate: string | null;
  hasNotePer100: boolean;
};

// unreadLines は、書き漏らした行の全部
export type MenuCheck = CheckReport & { unreadLines: UnreadLine[] } & (
    | { result: "accepted"; items: MenuItem[] }
    | { result: "rejected"; rejection: TableRejection }
  );

const maximumExamples = 10;

export const checkMenuRows = (
  rows: NonEmpty<MenuRow>,
  lines: readonly SourceLine[],
  now: Date,
): MenuCheck => {
  const { checked, unread, sizeUnknownCount, hasNotePer100 } = judgeRows(rows, lines);
  const rejectedRows = checked.flatMap(({ row: { name, size }, reason }) =>
    reason === undefined ? [] : [{ name, size, reason }],
  );
  const acceptedRows = checked.flatMap(({ row, reason }) => (reason === undefined ? [row] : []));
  const tableDate = findLatestDate(lines, now);
  const report = {
    rejectedRows,
    unreadRows: unread && {
      count: unread.lines.length,
      examples: unread.lines.slice(0, maximumExamples).map(({ text }) => text),
    },
    unreadLines: unread?.lines ?? [],
    tableDate: tableDate ?? null,
    hasNotePer100,
  };
  const rejection =
    rejectOutdated(tableDate, now) ??
    rejectManyRejectedRows(rejectedRows.length - sizeUnknownCount, rows.length) ??
    rejectManyUnreadRows(unread) ??
    rejectEnergyMismatch(acceptedRows) ??
    rejectManyPartlyReadRows(unread, acceptedRows);
  return rejection === undefined
    ? { ...report, result: "accepted", items: groupIntoItems(acceptedRows) }
    : { ...report, result: "rejected", rejection };
};

const judgeRows = (
  rows: readonly MenuRow[],
  lines: readonly SourceLine[],
): {
  checked: JudgedRow[];
  unread: UnreadLines | null;
  sizeUnknownCount: number;
  hasNotePer100: boolean;
} => {
  const { dishes = [], adjustments = [] } = Object.groupBy(rows, (row) =>
    hasNegativeValue(row) ? "adjustments" : "dishes",
  );
  const index = indexLines(lines);
  const table = placeTable(dishes, index);
  const conflictingKeys = findConflictingKeys(dishes);
  const unread = findUnreadLines(index.lines, table);
  const judged = table.placements.map((placement) => {
    const reason = findRejectionReason(placement, table, conflictingKeys);
    return {
      row: placement.row,
      reason,
      isSizeUnknown: reason === undefined && isSizeUnknown(placement, unread),
    };
  });
  return {
    checked: [
      ...judged.map(({ row, reason, ...found }): JudgedRow => ({
        row,
        reason: found.isSizeUnknown ? "size_omitted" : reason,
      })),
      ...adjustments.map((row): JudgedRow => ({ row, reason: "negative_value" })),
    ],
    unread,
    sizeUnknownCount: judged.filter((found) => found.isSizeUnknown).length,
    hasNotePer100: index.lines.some(
      ({ hasNumberCell, cells }) => !hasNumberCell && cells.some(({ text }) => isNotePer100(text)),
    ),
  };
};

const findRejectionReason = (
  placement: RowPlacement,
  table: PlacedTable,
  conflictingKeys: ReadonlySet<string>,
): RowRejectionReason | undefined => {
  if (!isRowOfReadableText(placement.row)) return "unsafe_text";
  if (conflictingKeys.has(toSizeKey(placement.row))) return "conflicting_values";
  if (!isPlaced(placement)) return "numbers_not_on_line";
  return lineRules.find(({ isBroken }) => isBroken(placement, table))?.reason;
};

const isSizeUnknown = (placement: RowPlacement, unread: UnreadLines | null): boolean =>
  placement.row.size === null &&
  isPlaced(placement) &&
  unread?.isFromPartlyReadLine(placement) === true;

const placeTable = (rows: readonly MenuRow[], index: LineIndex): PlacedTable => {
  const labels = {
    name: createLabelMatcher(rows.map(({ name }) => name)),
    size: createLabelMatcher(rows.flatMap(({ size }) => size ?? [])),
  };
  const linesByPage = Map.groupBy(index.lines, ({ page }) => page);
  const itemNames = new Set(rows.map(({ name }) => toLabel(name)));
  const sizes = new Set(rows.flatMap(({ size }) => (size === null ? [] : [toLabel(size)])));
  const energyColumn = createColumn(
    index.lines.flatMap((line) => line.cells.filter(isNumberCell).map((cell) => ({ line, cell }))),
    headingWords.kcal,
  );
  const valueCells = index.lines.flatMap((line) =>
    line.cells.filter(isValueCell).map((cell) => ({ line, cell })),
  );
  const valueColumns = {
    kcal: energyColumn,
    protein: createColumn(valueCells, headingWords.protein),
    fat: createColumn(valueCells, headingWords.fat),
    carbohydrate: createColumn(valueCells, headingWords.carbohydrate),
    salt: createColumn(valueCells, headingWords.salt),
  };
  const matchesRow = createRowMatcher(valueColumns);
  const ownerFinder = createOwnerFinder(linesByPage, {
    itemNames,
    sizes,
    hasEnergy: (line) =>
      line.cells.some(
        (cell) =>
          hasKcalUnit(cell) ||
          ((isNumberCell(cell) || isDash(cell)) &&
            energyColumn.findHeadedCell({ line, cell }) !== undefined),
      ),
  });
  const placements = assignOwnCells(placeRows(rows, index, labels, matchesRow), {
    linesByPage,
    itemNames,
    nameLabels: labels.name,
    energyColumn,
    matchesRow,
    ownerFinder,
  });
  const createAmountColumn = (
    words: HeadingWords,
    readAmounts: (row: MenuRow) => readonly (number | null)[],
  ): Column =>
    createColumn(
      placements.filter(isPlaced).flatMap(({ row, line, cells }) => {
        const amounts = readAmounts(row);
        return cells
          .filter(({ text }) => readNumbers(text).some((number) => amounts.includes(number)))
          .map((cell) => ({ line, cell }));
      }),
      words,
    );
  const otherNutrients = [
    ...new Set(rows.flatMap(({ others }) => others.map(({ nutrient }) => nutrient))),
  ];
  const rowsByItemName = Map.groupBy(rows, ({ name }) => toLabel(name));
  return {
    linesByPage,
    placements,
    labels,
    itemNames,
    sections: new Set(rows.flatMap(({ section }) => (section === null ? [] : [toLabel(section)]))),
    columns: {
      kcal: energyColumn,
      protein: createAmountColumn(headingWords.protein, ({ protein }) => [protein]),
      fat: createAmountColumn(headingWords.fat, ({ fat }) => [fat]),
      carbohydrate: createAmountColumn(headingWords.carbohydrate, ({ carbohydrate }) => [
        carbohydrate,
      ]),
      salt: createAmountColumn(headingWords.salt, ({ salt }) => [salt]),
    },
    otherColumns: new Map(
      otherNutrients.map((nutrient) => [
        nutrient,
        createAmountColumn(toHeadingWords(nutrient, otherNutrients), ({ others }) =>
          others.filter((other) => other.nutrient === nutrient).map(({ amount }) => amount),
        ),
      ]),
    ),
    sizes,
    sizesByItemName: new Map(
      [...rowsByItemName].map(([name, sameItem]) => [
        name,
        sameItem.flatMap(({ size }) => (size === null ? [] : [toLabel(size)])),
      ]),
    ),
    readPortion: createPortionReader(index.lines),
    matchesRow,
    valueColumns,
    ownerFinder,
    isWritten: createTextFinder(index.lines),
  };
};

const hasNegativeValue = ({ kcal, protein, fat, carbohydrate, salt, others }: MenuRow): boolean =>
  [kcal, protein, fat, carbohydrate, salt, ...others.map(({ amount }) => amount)].some(
    (value) => value !== null && value < 0,
  );

const findConflictingKeys = (rows: readonly MenuRow[]): ReadonlySet<string> =>
  new Set(
    [...Map.groupBy(rows, toSizeKey)]
      .filter(([, sameSize]) => new Set(sameSize.map(toValuesKey)).size > 1)
      .map(([key]) => key),
  );

const toValuesKey = ({ kcal, protein, fat, carbohydrate, salt, others }: MenuRow): string =>
  JSON.stringify([
    [kcal, protein, fat, carbohydrate, salt],
    others.map(({ nutrient, amount, unit }) => `${nutrient} ${amount} ${unit}`).toSorted(),
  ]);

const findLatestDate = (lines: readonly SourceLine[], now: Date): string | undefined => {
  const today = toDayInJapan(now);
  return lines
    .flatMap(({ text }) => findDates(text))
    .filter(({ firstDay }) => firstDay <= today)
    .map(({ lastDay }) => lastDay)
    .toSorted()
    .at(-1);
};

const rejectOutdated = (latestDate: string | undefined, now: Date): TableRejection | undefined =>
  latestDate !== undefined && latestDate < toSameDayLastYear(toDayInJapan(now))
    ? { reason: "outdated", latestDate }
    : undefined;

const toSameDayLastYear = (day: string): string => `${Number(day.slice(0, 4)) - 1}${day.slice(4)}`;

const rejectManyRejectedRows = (
  rejectedCount: number,
  rowCount: number,
): TableRejection | undefined =>
  rejectedCount > rowCount * maximumRejectedShare
    ? { reason: "too_many_rejected_rows", rejectedCount, rowCount }
    : undefined;

const maximumRejectedShare = 0.3;

const rejectManyUnreadRows = (unread: UnreadLines | null): TableRejection | undefined => {
  if (unread === null) return undefined;
  const unreadCount = unread.lines.filter(({ isPartlyRead }) => !isPartlyRead).length;
  const rowCount = countReadableRows(unread);
  return isOverUnreadShare(unreadCount, rowCount)
    ? { reason: "too_many_unread_rows", unreadCount, rowCount }
    : undefined;
};

const rejectManyPartlyReadRows = (
  unread: UnreadLines | null,
  acceptedRows: readonly MenuRow[],
): TableRejection | undefined => {
  if (unread === null) return undefined;
  const partlyReadCount = unread.lines.filter(({ isPartlyRead }) => isPartlyRead).length;
  const rowCount = countReadableRows(unread);
  return isOverUnreadShare(partlyReadCount, rowCount) || acceptedRows.length === 0
    ? { reason: "too_many_partly_read_rows", partlyReadCount, rowCount }
    : undefined;
};

const countReadableRows = ({ lines, readCount }: UnreadLines): number => lines.length + readCount;

const isOverUnreadShare = (count: number, rowCount: number): boolean =>
  count > Math.max(rowCount * maximumUnreadShare, toleratedUnreadCount);

const maximumUnreadShare = 0.1;
const toleratedUnreadCount = 1;

const rejectEnergyMismatch = (rows: readonly MenuRow[]): TableRejection | undefined => {
  const energies = rows.flatMap((row) => compareEnergy(row) ?? []);
  const mismatchedCount = energies.filter(({ isMismatched }) => isMismatched).length;
  return mismatchedCount > energies.length * maximumMismatchedShare
    ? { reason: "energy_mismatch", mismatchedCount, rowCount: energies.length }
    : undefined;
};

const maximumMismatchedShare = 0.1;
