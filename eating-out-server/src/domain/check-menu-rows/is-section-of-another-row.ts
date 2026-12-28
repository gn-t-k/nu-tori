import type { SourceCell, SourcePage } from "../source-page";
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
    .flatMap(toHeadingLabels)
    .filter((label) => sections.has(label) && !own.includes(label));
};

const listSectionsAbove = (
  { row, line, cells }: PlacedRow,
  { sections, linesByPage }: SectionedTable,
): string[] => {
  const nameCell = cells.find(({ text }) => toLabel(text).includes(toLabel(row.name)));
  const ownCells =
    nameCell === undefined ? cells.filter(isNumberCell) : cells.slice(cells.indexOf(nameCell));
  const listWritten = (above: IndexedLine): string[] =>
    above.cells
      .filter((cell) => ownCells.some((own) => overlapsHorizontally(cell, own)))
      .flatMap(toHeadingLabels)
      .filter((label) => sections.has(label));
  const lines = linesByPage.get(line.page) ?? [];
  const linesAbove = lines.slice(0, lines.indexOf(line)).toReversed();
  const ownSection = toLabel(row.section ?? "");
  const closest = linesAbove.findIndex(
    (above) =>
      !above.hasNumberCell && (above.label.includes(ownSection) || listWritten(above).length > 0),
  );
  if (closest === -1) return [];
  const headings = linesAbove.slice(closest);
  const end = headings.findIndex(({ hasNumberCell }) => hasNumberCell);
  const written = headings.slice(0, end === -1 ? undefined : end).flatMap(listWritten);
  // 「麺類メニュー」のように言葉の足された見出しでは、どの欄かを決められない
  return written.length > 0 ? written : [ownSection];
};

const listSectionsBeforeTable = (
  { line }: PlacedRow,
  { sections, linesByPage }: SectionedTable,
): string[] => {
  const pages = [...linesByPage.keys()];
  const linesBefore = linesByPage.get(pages[pages.indexOf(line.page) - 1] ?? line.page) ?? [];
  if (linesBefore.some(({ hasNumberCell }) => hasNumberCell)) return [];
  const labels = linesBefore.flatMap(({ cells }) => cells.flatMap(toHeadingLabels));
  const found = [...new Set(labels)].filter((label) => sections.has(label));
  return found.length === 1 ? found : [];
};

// 「麺類(温・冷)」や「麺類 ※数量限定」のように、欄の名前のうしろに注が付く
const toHeadingLabels = ({ text }: SourceCell): string[] =>
  [/※/u, /[※(（]/u].map((note) => toLabel(text.split(note)[0] ?? ""));
