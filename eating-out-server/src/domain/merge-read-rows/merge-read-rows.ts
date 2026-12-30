import type { RejectedRow, RememberedRow } from "../check-menu-rows";
import { groupIntoItems } from "../check-menu-rows";
import type { MenuItem } from "../menu";
import type { MenuRow } from "../menu-row";
import { takeoutSection } from "../takeout-section";
import { toItemKey } from "../to-item-key";

type ReadPage = { rows: readonly MenuRow[]; rejectedRows: readonly RememberedRow[] };

type Merged = { items: MenuItem[]; rejectedRows: RememberedRow[] };

export const mergeReadRows = (pages: readonly ReadPage[]): Merged => {
  const placed = pages.flatMap(({ rows }, page) =>
    rows.filter(isNamedAlone).map((row) => ({ page, row })),
  );
  const groups = Map.groupBy(placed, ({ row }) => toKey(row));
  const isConflicting = (key: string): boolean => hasConflict(groups.get(key) ?? []);
  const rows = placed
    .filter(({ page, row }) => {
      const same = groups.get(toKey(row)) ?? [];
      return !hasConflict(same) && page === findFullestPage(same);
    })
    .map(({ row }) => row);
  const conflicts = [...groups].flatMap(([key, [first]]): RememberedRow[] =>
    first !== undefined && isConflicting(key)
      ? [{ name: first.row.name, size: first.row.size, reason: "conflicting_values" }]
      : [],
  );
  const rejected = pages
    .flatMap(({ rejectedRows }, page) => rejectedRows.map((row) => ({ page, row })))
    .filter(({ page, row }) => {
      const same = groups.get(toKey(row)) ?? [];
      return isNamedAlone(row) && (same.length === 0 || same.some((read) => read.page === page));
    })
    .map(({ row }) => row);
  return {
    items: groupIntoItems(rows),
    rejectedRows: [
      ...new Map([...conflicts, ...rejected].map((row) => [toKey(row), row])).values(),
    ],
  };
};

// 「〃」は上の行の品を指すので、その行だけでは何の品か分からない
const isNamedAlone = ({ name }: Pick<MenuRow, "name">): boolean => !name.includes("〃");

type PlacedRow = { page: number; row: MenuRow };

const toKey = ({ name, size }: Pick<RejectedRow, "name" | "size">): string =>
  JSON.stringify([toItemKey(name), size === null ? null : toItemKey(size)]);

// 1つの表の中で区分が違う同じ名前の品は、別の品とみる
const hasConflict = (rows: readonly PlacedRow[]): boolean =>
  rows.some((one, index) =>
    rows
      .slice(index + 1)
      .some(
        (other) =>
          !(one.page === other.page && one.row.section !== other.row.section) &&
          isDifferent(one.row, other.row),
      ),
  );

// 片方だけが公表している栄養は、食い違いとみない
const isDifferent = (one: MenuRow, other: MenuRow): boolean =>
  nutrients.some(
    (nutrient) =>
      one[nutrient] !== null && other[nutrient] !== null && one[nutrient] !== other[nutrient],
  );

// 持ち帰りの品を残すと、店内の品と同じ値でも、店内の値として使えなくなる
const findFullestPage = (rows: readonly PlacedRow[]): number | undefined =>
  rows.toSorted(
    (a, b) =>
      Number(takeoutSection.isUsedIn(a.row.section)) -
        Number(takeoutSection.isUsedIn(b.row.section)) ||
      countKnown(b.row) - countKnown(a.row) ||
      a.page - b.page,
  )[0]?.page;

const countKnown = (row: MenuRow): number =>
  nutrients.filter((nutrient) => row[nutrient] !== null).length;

const nutrients = ["kcal", "protein", "fat", "carbohydrate", "salt"] as const;
