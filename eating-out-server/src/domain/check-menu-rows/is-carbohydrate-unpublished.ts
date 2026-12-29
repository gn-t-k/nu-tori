import type { SourceCell } from "../source-page";
import type { HeadedCell } from "./create-column";
import type { PlacedRow } from "./place-rows";
import { findHeadedCells, type PlacedTable } from "./placed-table";
import { toLabel } from "./to-label";

export const isCarbohydrateUnpublished = (
  placed: PlacedRow,
  { otherColumns, valueColumns }: PlacedTable,
): boolean => {
  const hasCarbohydrateHeading = ({ line: { page, textCellsOnPage } }: HeadedCell): boolean =>
    textCellsOnPage.some(isCarbohydrateHeading) ||
    valueColumns.carbohydrate
      .listHeadedPlaces({ page, index: Infinity })
      .some(({ line }) => line.page === page);
  return placed.row.others
    .filter(({ nutrient }) => toLabel(nutrient) === sugar)
    .flatMap(({ nutrient, amount }) => {
      const column = otherColumns.get(nutrient);
      return column === undefined ? [] : findHeadedCells(placed, { amount, column });
    })
    .some((sugarCell) => !hasCarbohydrateHeading(sugarCell));
};

const sugar = "糖質";

const isCarbohydrateHeading = ({ text }: SourceCell): boolean =>
  /炭水|carbohydrate/u.test(text) &&
  text.length <= maximumHeadingLength &&
  !/^[※*]|。|です|ます/u.test(text);

const maximumHeadingLength = 20;
