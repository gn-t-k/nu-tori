import type { SourceCell } from "../source-page";

// kcal の値を越えたあとに品名が来たら、そこからを次の品と見る
export const splitIntoItems = (
  cells: readonly SourceCell[],
  energyCells: readonly SourceCell[],
  startsWithName: (cells: readonly SourceCell[]) => boolean,
): SourceCell[][] => {
  const items: SourceCell[][] = [];
  for (const [index, cell] of cells.entries()) {
    const item = items.at(-1);
    const start = item?.[0];
    const isBeyondEnergy =
      start !== undefined &&
      energyCells.some((energy) => start.x < energy.x && energy.x + energy.width <= cell.x);
    if (item === undefined || (isBeyondEnergy && startsWithName(cells.slice(index)))) {
      items.push([cell]);
    } else {
      item.push(cell);
    }
  }
  return items;
};
