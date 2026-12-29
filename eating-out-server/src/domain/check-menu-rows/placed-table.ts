import type { SourceCell } from "../source-page";
import type { Column, HeadedCell } from "./create-column";
import type { LabelMatcher } from "./create-label-matcher";
import type { OwnerFinder } from "./create-owner-finder";
import type { PortionReader } from "./create-portion-reader";
import type { RowMatcher } from "./create-row-matcher";
import type { Nutrient } from "./heading-words";
import { readNumbers } from "./index-lines";
import type { SectionedTable } from "./is-section-of-another-row";
import type { PlacedRow, RowPlacement } from "./place-rows";
import type { RowRejectionReason } from "./row-rejection-reason";

export type PlacedTable = SectionedTable & {
  placements: readonly RowPlacement[];
  labels: { name: LabelMatcher; size: LabelMatcher };
  itemNames: ReadonlySet<string>;
  sizes: ReadonlySet<string>;
  sizesByItemName: ReadonlyMap<string, readonly string[]>;
  columns: Record<Nutrient, Column>;
  valueColumns: Record<Nutrient, Column>;
  otherColumns: ReadonlyMap<string, Column>;
  readPortion: PortionReader;
  matchesRow: RowMatcher;
  ownerFinder: OwnerFinder;
  isWritten: (text: string) => boolean;
};

export type RowCheck = (placed: PlacedRow, table: PlacedTable) => boolean;
export type LineRule = { reason: RowRejectionReason; isBroken: RowCheck };

export type ColumnAmount = { amount: number; column: Column };

export const listAmounts = (
  { row }: PlacedRow,
  { columns, otherColumns }: PlacedTable,
): ColumnAmount[] => [
  ...[
    { amount: row.kcal, column: columns.kcal },
    { amount: row.protein, column: columns.protein },
    { amount: row.fat, column: columns.fat },
    { amount: row.carbohydrate, column: columns.carbohydrate },
    { amount: row.salt, column: columns.salt },
  ].flatMap(({ amount, column }) => (amount === null ? [] : [{ amount, column }])),
  ...row.others.flatMap(({ nutrient, amount }) => {
    const column = otherColumns.get(nutrient);
    return column === undefined ? [] : [{ amount, column }];
  }),
];

export const findAmountCells = ({ cells }: PlacedRow, amount: number): SourceCell[] =>
  cells.filter(({ text }) => readNumbers(text).includes(amount));

export const findHeadedCells = (
  placed: PlacedRow,
  { amount, column }: ColumnAmount,
): HeadedCell[] =>
  findAmountCells(placed, amount).flatMap(
    (cell) => column.findHeadedCell({ line: placed.line, cell }) ?? [],
  );
