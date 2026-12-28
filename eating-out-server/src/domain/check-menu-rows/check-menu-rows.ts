import { findDates } from "../find-dates";
import { isPlainText } from "../is-plain-text";
import {
  maximumNameLength,
  maximumNutrientLength,
  maximumSizeLength,
  type MenuItem,
} from "../menu";
import type { MenuRow, NonEmpty } from "../menu-row";
import type { SourceLine } from "../to-source-lines";
import { createEnergyCheck } from "./create-energy-check";
import { createLabelMatcher } from "./create-label-matcher";
import { createTextFinder } from "./create-text-finder";
import { indexLines } from "./index-lines";
import { lineRules, type PlacedTable } from "./line-rules";
import { type PlacedRow, placeRows, type RowPlacement } from "./place-rows";
import { reasonsOfRememberedRows, type RowRejectionReason } from "./row-rejection-reason";
import { toLabel } from "./to-label";

export type RejectedRow = Pick<MenuRow, "name" | "size"> & { reason: RowRejectionReason };

export type RememberedRow = RejectedRow & { reason: (typeof reasonsOfRememberedRows)[number] };

export const isRememberedRow = (row: RejectedRow): row is RememberedRow =>
  reasonsOfRememberedRows.some((reason) => reason === row.reason);

export type TableRejection =
  | { reason: "outdated"; latestDate: string }
  | { reason: "too_many_rejected_rows"; rejectedCount: number; rowCount: number }
  | { reason: "energy_mismatch"; mismatchedCount: number; rowCount: number };

export type MenuCheck =
  | { result: "accepted"; items: MenuItem[]; rejectedRows: RejectedRow[] }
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
    ? { result: "accepted", items: groupIntoItems(acceptedRows), rejectedRows }
    : { result: "rejected", rejection, rejectedRows };
};

type JudgedRow = { row: MenuRow; reason: RowRejectionReason | undefined };

const judgeRows = (rows: readonly MenuRow[], lines: readonly SourceLine[]): JudgedRow[] => {
  const { dishes = [], adjustments = [] } = Object.groupBy(rows, (row) =>
    hasNegativeValue(row) ? "adjustments" : "dishes",
  );
  const table = placeTable(dishes, lines);
  const conflictingKeys = findConflictingKeys(dishes);
  return [
    ...table.placements.map((placement) => ({
      row: placement.row,
      reason: findRejectionReason(placement, table, conflictingKeys),
    })),
    ...adjustments.map((row): JudgedRow => ({ row, reason: "negative_value" })),
  ];
};

const findRejectionReason = (
  placement: RowPlacement,
  table: PlacedTable,
  conflictingKeys: ReadonlySet<string>,
): RowRejectionReason | undefined => {
  if (!isRowOfReadableText(placement.row)) return "unsafe_text";
  if (conflictingKeys.has(toSizeKey(placement.row))) return "conflicting_values";
  if (placement.line === undefined) return "numbers_not_on_line";
  return lineRules.find(({ isBroken }) => isBroken(placement, table))?.reason;
};

const placeTable = (rows: readonly MenuRow[], lines: readonly SourceLine[]): PlacedTable => {
  const labels = {
    name: createLabelMatcher(rows.map(({ name }) => name)),
    size: createLabelMatcher(rows.flatMap(({ size }) => size ?? [])),
  };
  const index = indexLines(lines);
  const placements = placeRows(rows, index, labels);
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
    isWritten: createTextFinder(index.lines),
  };
};

const isPlaced = (placement: RowPlacement): placement is PlacedRow => placement.line !== undefined;

const isRowOfReadableText = ({ section, name, size, others }: MenuRow): boolean =>
  isReadableText(name, maximumNameLength) &&
  (section === null || isReadableText(section, maximumNameLength)) &&
  (size === null || isReadableText(size, maximumSizeLength)) &&
  others.every(({ nutrient }) => isReadableText(nutrient, maximumNutrientLength));

const hasNegativeValue = ({ kcal, protein, fat, carbohydrate, salt, others }: MenuRow): boolean =>
  [kcal, protein, fat, carbohydrate, salt, ...others.map(({ amount }) => amount)].some(
    (value) => value !== null && value < 0,
  );

const isReadableText = (text: string, maximumLength: number): boolean =>
  isPlainText(text, maximumLength) && toLabel(text) !== "";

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
  const today = toDayInJapan(now);
  const latestDate = lines
    .flatMap(({ text }) => findDates(text))
    .filter(({ firstDay }) => firstDay <= today)
    .map(({ lastDay }) => lastDay)
    .toSorted()
    .at(-1);
  return latestDate !== undefined && latestDate < toSameDayLastYear(today)
    ? { reason: "outdated", latestDate }
    : undefined;
};

const toDayInJapan = (time: Date): string =>
  new Date(time.getTime() + 9 * 3_600_000).toISOString().slice(0, 10);

const toSameDayLastYear = (day: string): string => `${Number(day.slice(0, 4)) - 1}${day.slice(4)}`;

const rejectManyRejectedRows = (
  rejectedCount: number,
  rowCount: number,
): TableRejection | undefined =>
  rejectedCount > rowCount * maximumRejectedShare
    ? { reason: "too_many_rejected_rows", rejectedCount, rowCount }
    : undefined;

const maximumRejectedShare = 0.3;

const rejectEnergyMismatch = (rows: readonly MenuRow[]): TableRejection | undefined => {
  const energies = rows.flatMap(({ kcal, protein, fat, carbohydrate }) =>
    protein === null || fat === null || carbohydrate === null
      ? []
      : [
          {
            kcal,
            computed:
              protein * kcalPerGram.protein +
              fat * kcalPerGram.fat +
              carbohydrate * kcalPerGram.carbohydrate,
          },
        ],
  );
  const mismatchedCount = energies.filter(
    ({ kcal, computed }) =>
      Math.abs(computed - kcal) > Math.max(kcal * toleratedEnergyShare, toleratedKcal),
  ).length;
  return mismatchedCount > energies.length * maximumMismatchedShare
    ? { reason: "energy_mismatch", mismatchedCount, rowCount: energies.length }
    : undefined;
};

const kcalPerGram = { protein: 4, fat: 9, carbohydrate: 4 };
const toleratedEnergyShare = 0.15;
const toleratedKcal = 15;
const maximumMismatchedShare = 0.1;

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
