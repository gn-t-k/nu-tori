import type { SourceCell } from "../source-page";
import type { HeadedCell } from "./create-column";
import { type IndexedLine, isNumberCell } from "./index-lines";
import { listCellsAbove } from "./list-cells-above";
import type { PlacedTable } from "./placed-table";

// 温と冷のように1つの品の行に kcal の列が2つ以上あり、その一部だけを書き出したか
export const isPartlyRead = (
  { line, cells }: { line: IndexedLine; cells: readonly SourceCell[] },
  isWritten: (cell: SourceCell) => boolean,
  table: PlacedTable,
): boolean => {
  const energies = cells.flatMap((cell) => {
    const headed = findEnergyHeading({ line, cell }, table);
    return headed === undefined
      ? []
      : [{ headed, portion: table.readPortion(headed)?.kind, isUsed: isWritten(cell) }];
  });
  const isPerServing = energies.some(({ portion }) => portion === "serving");
  const used = energies.filter(({ isUsed }) => isUsed);
  return energies.some(
    ({ headed, portion, isUsed }) =>
      !isUsed &&
      portion !== "per" &&
      !(portion === "size" && isPerServing) &&
      used.some((other) => isHeadedOnSameLine(headed, other.headed)),
  );
};

const findEnergyHeading = (
  found: Pick<HeadedCell, "line" | "cell">,
  { columns, valueColumns }: PlacedTable,
): HeadedCell | undefined => {
  if (!isNumberCell(found.cell)) return undefined;
  const headed = columns.kcal.findHeadedCell(found);
  const isUnderAnotherNutrient = (): boolean =>
    [valueColumns.protein, valueColumns.fat, valueColumns.carbohydrate, valueColumns.salt].some(
      (column) => column.findHeadedCell(found) !== undefined,
    );
  return headed === undefined || isUnderAnotherAmount(headed) || isUnderAnotherNutrient()
    ? undefined
    : headed;
};

// 「カロリーと価格の表」のような題の下では、値段や重さの列も kcal の見出しの下に見える
const isUnderAnotherAmount = ({ line, cell, heading }: HeadedCell): boolean =>
  listCellsAbove(line, cell).some(
    ({ text, y }) => y >= heading.start.y && anotherAmount.test(text),
  );

const anotherAmount =
  /価格|値段|売価|税込|税抜|円|重量|重さ|内容量|割合|比率|%|(?:^|[(])(?:g|ml)(?:$|[)])/u;

const isHeadedOnSameLine = ({ heading: a }: HeadedCell, { heading: b }: HeadedCell): boolean =>
  Math.abs(a.start.y - b.start.y) < Math.min(a.start.height, b.start.height);
