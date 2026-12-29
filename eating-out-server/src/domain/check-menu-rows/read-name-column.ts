import type { SourceCell } from "../source-page";
import { columnGap } from "../to-source-lines";
import { energyWord } from "./heading-words";
import { type IndexedLine, isValueCell, joinCells } from "./index-lines";
import { overlapsHorizontally } from "./list-cells-above";
import { toLabel } from "./to-label";

export type WrittenName = {
  kind: "item" | "fragment" | "other" | "note" | "heading";
  label: string;
  cells: SourceCell[];
};

export type NameColumnLine = {
  line: IndexedLine;
  hasValues: boolean;
  size: string;
  name: WrittenName | undefined;
};

export type NameColumnWords = {
  itemNames: ReadonlySet<string>;
  sizes: ReadonlySet<string>;
  hasEnergy: (line: IndexedLine) => boolean;
};

export const readNameColumn = (
  lines: readonly IndexedLine[],
  { itemNames, sizes, hasEnergy }: NameColumnWords,
): NameColumnLine[] | undefined => {
  if (lines.some((line) => hasEnergy(line) && hasTextBetweenValues(line, sizes))) return undefined;
  const readName = createNameReader(itemNames);
  const readLines = lines.map((line) => ({ line, cells: listLeadingCells(line, sizes) }));
  const column = coverCells(
    readLines.flatMap(({ cells }) => cells.filter(({ text }) => itemNames.has(toLabel(text)))),
  );
  if (column === undefined) return undefined;
  const isInColumn = (cell: SourceCell): boolean => overlapsHorizontally(cell, column);
  const named = readLines.flatMap(({ line, cells }): NameColumnLine[] => {
    const inColumn = cells.filter(
      (cell) =>
        isInColumn(cell) || cells.some((other) => isInColumn(other) && touches(cell, other)),
    );
    const size = toLabel(joinCells(line.cells.filter(({ text }) => sizes.has(toLabel(text)))));
    const hasValues = hasEnergy(line);
    const written = readName(inColumn);
    const isHeading = !hasValues && written?.kind !== "item" && isEnergyHeading(cells);
    const name = isHeading ? toHeading(cells) : written;
    return hasValues || name !== undefined ? [{ line, hasValues, size, name }] : [];
  });
  return named.map((current, index) =>
    endsWrappedName(current, named[index - 1], itemNames) ||
    endsWrappedName(current, named[index - 2], itemNames)
      ? { ...current, name: { ...current.name, kind: "fragment" } }
      : current,
  );
};

const endsWrappedName = (
  current: NameColumnLine,
  above: NameColumnLine | undefined,
  itemNames: ReadonlySet<string>,
): current is NameColumnLine & { name: WrittenName } =>
  current.name?.kind === "item" &&
  !current.hasValues &&
  above?.name?.kind === "fragment" &&
  itemNames.has(above.name.label + current.name.label);

export const listLeadingCells = (
  { cells }: IndexedLine,
  sizes: ReadonlySet<string>,
): SourceCell[] => {
  const texts = cells.filter(({ text }) => !sizes.has(toLabel(text)));
  const firstValue = texts.findIndex(isValueCell);
  return texts.slice(0, firstValue === -1 ? undefined : firstValue).filter(isWord);
};

const createNameReader = (
  itemNames: ReadonlySet<string>,
): ((cells: readonly SourceCell[]) => WrittenName | undefined) => {
  const allItemNames = [...itemNames].join("\n");
  const findKind = (label: string): WrittenName["kind"] => {
    if (itemNames.has(label)) return "item";
    return allItemNames.includes(label) ? "fragment" : "other";
  };
  return (cells) => {
    const firstNote = cells.findIndex(isNote);
    const nameCells = cells.slice(0, firstNote === -1 ? undefined : firstNote);
    if (nameCells.length === 0) {
      return cells.length === 0
        ? undefined
        : { kind: "note", label: toLabel(joinCells(cells)), cells: [...cells] };
    }
    const label = toLabel(joinCells(nameCells));
    return { kind: findKind(label), label, cells: nameCells };
  };
};

const isEnergyHeading = (cells: readonly SourceCell[]): boolean =>
  cells.some(({ text }) => energyWord.test(toLabel(text)));

const toHeading = (cells: SourceCell[]): WrittenName => ({
  kind: "heading",
  label: toLabel(joinCells(cells)),
  cells,
});

const isNote = ({ text }: SourceCell): boolean => /^[※*]/u.test(text.normalize("NFKC").trim());

const isWord = ({ text }: SourceCell): boolean => /[\p{L}\p{N}]/u.test(text);

const hasTextBetweenValues = ({ cells }: IndexedLine, sizes: ReadonlySet<string>): boolean => {
  const isValue = (cell: SourceCell): boolean =>
    isValueCell(cell) && !sizes.has(toLabel(cell.text));
  return cells
    .slice(cells.findIndex(isValue), cells.findLastIndex(isValue) + 1)
    .some((cell) => !isValue(cell) && isWord(cell) && !unitOnly.test(toLabel(cell.text)));
};

const unitOnly = /^(?:kcal|kj|(?:m|μ)?g|ml|%)$/u;

const coverCells = (cells: readonly SourceCell[]): Pick<SourceCell, "x" | "width"> | undefined => {
  if (cells.length === 0) return undefined;
  const x = Math.min(...cells.map((cell) => cell.x));
  return { x, width: Math.max(...cells.map((cell) => cell.x + cell.width)) - x };
};

const touches = (a: SourceCell, b: SourceCell): boolean =>
  Math.max(a.x, b.x) - Math.min(a.x + a.width, b.x + b.width) <= a.height * columnGap;
