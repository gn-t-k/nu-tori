import { findDates } from "../find-dates";
import { isPlainText } from "../is-plain-text";
import {
  maximumNameLength,
  maximumNutrientLength,
  maximumSizeLength,
  type Menu,
  type MenuItem,
} from "../menu";
import type { MenuRow, NonEmpty } from "../menu-row";
import type { SourceLine } from "../to-source-lines";
import { createEnergyCheck } from "./create-energy-check";
import { createLabelMatcher } from "./create-label-matcher";
import { indexLines } from "./index-lines";
import { lineRules, type PlacedTable } from "./line-rules";
import { type PlacedRow, placeRows, type RowPlacement } from "./place-rows";
import type { RowRejectionReason } from "./row-rejection-reason";
import { toLabel } from "./to-label";

export type RejectedRow = Pick<MenuRow, "name" | "size"> & { reason: RowRejectionReason };

export type TableRejection =
  | { reason: "outdated"; latestDate: string }
  | { reason: "too_many_rejected_rows"; rejectedCount: number; rowCount: number }
  | { reason: "energy_mismatch"; mismatchedCount: number; rowCount: number };

export type MenuCheck =
  | { result: "accepted"; menu: Menu; rejectedRows: RejectedRow[] }
  | { result: "rejected"; rejection: TableRejection; rejectedRows: RejectedRow[] };

export const checkMenuRows = (
  rows: NonEmpty<MenuRow>,
  lines: readonly SourceLine[],
  now: Date,
): MenuCheck => {
  const checked = judgeRows(rows, lines);
  const rejectedRows = checked.flatMap(({ row: { name, size }, reason }) =>
    reason === undefined ? [] : [{ name, size, reason }],
  );
  const acceptedRows = checked.flatMap(({ row, reason }) => (reason === undefined ? [row] : []));
  const rejection =
    rejectOutdated(lines, now) ??
    rejectManyRejectedRows(rejectedRows.length, rows.length) ??
    rejectEnergyMismatch(acceptedRows);
  return rejection === undefined
    ? {
        result: "accepted",
        menu: {
          items: groupIntoItems(acceptedRows),
          rejectedSizes: rejectedRows.map(({ name, size }) => ({ name, size })),
        },
        rejectedRows,
      }
    : { result: "rejected", rejection, rejectedRows };
};

type JudgedRow = { row: MenuRow; reason: RowRejectionReason | undefined };

const judgeRows = (rows: readonly MenuRow[], lines: readonly SourceLine[]): JudgedRow[] => {
  const table = placeTable(rows, lines);
  const conflictingKeys = findConflictingKeys(rows);
  return table.placements.map((placement) => ({
    row: placement.row,
    reason: findRejectionReason(placement, table, conflictingKeys),
  }));
};

const findRejectionReason = (
  placement: RowPlacement,
  table: PlacedTable,
  conflictingKeys: ReadonlySet<string>,
): RowRejectionReason | undefined => {
  if (!isRowOfPlainText(placement.row)) return "unsafe_text";
  if (conflictingKeys.has(toSizeKey(placement.row))) return "conflicting_values";
  if (placement.line === undefined) return "numbers_not_on_line";
  return lineRules.find(({ isBroken }) => isBroken(placement, table))?.reason;
};

const placeTable = (rows: readonly MenuRow[], lines: readonly SourceLine[]): PlacedTable => {
  const labels = {
    name: createLabelMatcher(rows.map(({ name }) => name)),
    size: createLabelMatcher(rows.flatMap(({ size }) => size ?? [])),
  };
  const placements = placeRows(rows, indexLines(lines), labels);
  const rowsByItemName = Map.groupBy(rows, ({ name }) => toLabel(name));
  return {
    placements,
    labels,
    itemNames: [...rowsByItemName.keys()],
    sizes: new Set(rows.flatMap(({ size }) => (size === null ? [] : [toLabel(size)]))),
    sizesByItemName: new Map(
      [...rowsByItemName].map(([name, sameItem]) => [
        name,
        sameItem.flatMap(({ size }) => (size === null ? [] : [toLabel(size)])),
      ]),
    ),
    isEnergyLabeled: createEnergyCheck(placements.filter(isPlaced)),
  };
};

const isPlaced = (placement: RowPlacement): placement is PlacedRow => placement.line !== undefined;

const isRowOfPlainText = ({ section, name, size, others }: MenuRow): boolean =>
  isPlainText(name, maximumNameLength) &&
  (section === null || isPlainText(section, maximumNameLength)) &&
  (size === null || isPlainText(size, maximumSizeLength)) &&
  others.every(({ nutrient }) => isPlainText(nutrient, maximumNutrientLength));

const findConflictingKeys = (rows: readonly MenuRow[]): ReadonlySet<string> =>
  new Set(
    [...Map.groupBy(rows, toSizeKey)]
      .filter(([, sameSize]) => new Set(sameSize.map(toValuesKey)).size > 1)
      .map(([key]) => key),
  );

const toSizeKey = ({ section, name, size }: MenuRow): string =>
  JSON.stringify([section, name, size].map((text) => toLabel(text ?? "")));

const toValuesKey = ({ kcal, protein, fat, carbohydrate, salt, others }: MenuRow): string =>
  JSON.stringify([
    [kcal, protein, fat, carbohydrate, salt],
    others.map(({ nutrient, amount, unit }) => `${nutrient} ${amount} ${unit}`).toSorted(),
  ]);

const rejectOutdated = (lines: readonly SourceLine[], now: Date): TableRejection | undefined => {
  const dates = lines.flatMap(({ text }) => findDates(text)).map((date) => date.getTime());
  if (dates.length === 0) return undefined;
  const latest = new Date(Math.max(...dates));
  const oneYearAgo = new Date(now);
  oneYearAgo.setUTCFullYear(now.getUTCFullYear() - 1);
  return latest < oneYearAgo
    ? { reason: "outdated", latestDate: latest.toISOString().slice(0, 10) }
    : undefined;
};

const rejectManyRejectedRows = (
  rejectedCount: number,
  rowCount: number,
): TableRejection | undefined =>
  rejectedCount > rowCount * 0.3
    ? { reason: "too_many_rejected_rows", rejectedCount, rowCount }
    : undefined;

const rejectEnergyMismatch = (rows: readonly MenuRow[]): TableRejection | undefined => {
  const energies = rows.flatMap(({ kcal, protein, fat, carbohydrate }) =>
    protein === null || fat === null || carbohydrate === null
      ? []
      : [{ kcal, computed: protein * 4 + fat * 9 + carbohydrate * 4 }],
  );
  const mismatchedCount = energies.filter(
    ({ kcal, computed }) => Math.abs(computed - kcal) > Math.max(kcal * 0.15, 15),
  ).length;
  return mismatchedCount > energies.length * 0.1
    ? { reason: "energy_mismatch", mismatchedCount, rowCount: energies.length }
    : undefined;
};

const groupIntoItems = (rows: readonly MenuRow[]): MenuItem[] =>
  [...Map.groupBy(rows, ({ section, name }) => JSON.stringify([section, name])).values()].flatMap(
    (sizes) => {
      const [first] = sizes;
      if (first === undefined) return [];
      const uniqueSizes = new Map(sizes.map((row) => [toSizeKey(row), row]));
      return [
        {
          section: first.section,
          name: first.name,
          sizes: [...uniqueSizes.values()].map(
            ({ section: _section, name: _name, ...size }) => size,
          ),
        },
      ];
    },
  );
