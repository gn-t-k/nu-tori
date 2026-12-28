import type { SourcePage } from "../source-page";
import { type IndexedLine, isNumberCell } from "./index-lines";
import { overlapsHorizontally } from "./list-cells-above";
import type { PlacedRow } from "./place-rows";
import { toLabel } from "./to-label";

export type SectionedTable = {
  sections: ReadonlySet<string>;
  linesByPage: ReadonlyMap<SourcePage, readonly IndexedLine[]>;
};

export const isSectionOfAnotherRow = (placed: PlacedRow, table: SectionedTable): boolean => {
  const { row, label } = placed;
  if (row.section === null || label.includes(toLabel(row.section))) return false;
  const [written = []] = [
    listSectionsOnLine(placed, table),
    listSectionsAbove(placed, table),
    listSectionsBeforeTable(placed, table),
  ].filter((sections) => sections.length > 0);
  return written.length > 0 && !written.includes(toLabel(row.section));
};

const listSectionsOnLine = ({ row, cells }: PlacedRow, { sections }: SectionedTable): string[] => {
  const own = [row.name, row.size ?? ""].map(toLabel);
  const numbersStart = cells.find(isNumberCell)?.x ?? Infinity;
  return cells
    .filter(({ x }) => x < numbersStart)
    .map(({ text }) => toLabel(text))
    .filter((label) => sections.has(label) && !own.includes(label));
};

const listSectionsAbove = (
  { row, line, cells }: PlacedRow,
  { sections, linesByPage }: SectionedTable,
): string[] => {
  const nameCell = cells.find(({ text }) => toLabel(text) === toLabel(row.name));
  const ownCells =
    nameCell === undefined ? cells.filter(isNumberCell) : cells.slice(cells.indexOf(nameCell));
  const [closest = []] = (linesByPage.get(line.page) ?? [])
    .filter((above) => above.y < line.y && !above.hasNumberCell)
    .toReversed()
    .map((above) => {
      const label = above.cells
        .filter((cell) => ownCells.some((own) => overlapsHorizontally(cell, own)))
        .map(({ text }) => toLabel(text))
        .join("");
      return [...sections].filter((section) => label.includes(section));
    })
    .filter((found) => found.length > 0);
  return closest;
};

const listSectionsBeforeTable = (
  { line }: PlacedRow,
  { sections, linesByPage }: SectionedTable,
): string[] => {
  const pages = [...linesByPage.keys()];
  const linesBefore = linesByPage.get(pages[pages.indexOf(line.page) - 1] ?? line.page) ?? [];
  if (linesBefore.some(({ hasNumberCell }) => hasNumberCell)) return [];
  const labels = linesBefore.flatMap(({ cells }) => cells.map(({ text }) => toLabel(text)));
  const found = [...new Set(labels)].filter((label) => sections.has(label));
  return found.length === 1 ? found : [];
};
