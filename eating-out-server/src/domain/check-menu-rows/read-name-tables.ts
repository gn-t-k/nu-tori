import type { SourceCell } from "../source-page";
import { energyWord, isOnlyNutrientName } from "./heading-words";
import { type IndexedLine, isDash, isValueCell, joinCells } from "./index-lines";
import { overlapsHorizontally } from "./list-cells-above";
import { toLabel } from "./to-label";

// unlisted は、書き出した品名に無い言葉。wrapped は、折り返した品名か、その続きかもしれないもの。ambiguous は、2つの品名とも、折り返した1つの品名とも読めるもの
export type WrittenName = {
  kind: "item" | "unlisted" | "wrapped" | "ambiguous" | "note";
  label: string;
  cells: readonly SourceCell[];
  otherWords: readonly string[];
  top: number;
  bottom: number;
  bottomWithNotes: number;
  lines: readonly IndexedLine[];
  noteLines: readonly IndexedLine[];
};

export type NameTable = {
  names: readonly WrittenName[];
  rows: readonly SizeRow[];
  isReadable: boolean;
};
export type SizeRow = { line: IndexedLine; y: number; size: string | undefined };

export type NameWords = {
  itemNames: ReadonlySet<string>;
  sizes: ReadonlySet<string>;
  hasEnergy: (line: IndexedLine) => boolean;
};

export type LineText = SizeRow & {
  kind: "row" | "heading" | "text";
  words: readonly SourceCell[];
  sizeCells: readonly SourceCell[];
};

export const readLineTexts = (lines: readonly IndexedLine[], words: NameWords): LineText[] =>
  isSideBySide(lines.filter(words.hasEnergy)) ? [] : lines.map((line) => readLine(line, words));

export const readNameTables = (
  texts: readonly LineText[],
  itemNames: ReadonlySet<string>,
): NameTable[] => {
  const isApart = createApartFinder(texts);
  return splitAt(texts, (text) => text.kind === "heading" || isApart(text))
    .map((part) => ({ names: readNames(part, itemNames), rows: part.filter(isRow) }))
    .filter(({ rows }) => rows.length > 0)
    .map((table) => ({
      ...table,
      isReadable:
        !hasUnknownSize(table.rows) && !table.names.some(({ kind }) => kind === "ambiguous"),
    }));
};

const hasUnknownSize = (rows: readonly LineText[]): boolean => {
  const sizeCells = rows.flatMap(({ sizeCells: cells }) => cells);
  return rows.some(({ words }) =>
    words.some((word) => sizeCells.some((cell) => overlapsHorizontally(word, cell))),
  );
};

const isSideBySide = (lines: readonly IndexedLine[]): boolean => {
  const firstValueX = Math.min(
    ...lines.flatMap(({ cells }) => cells.filter(isValueCell)).map(({ x }) => x),
  );
  return lines.some(({ cells }) =>
    cells
      .slice(0, cells.findLastIndex(isValueCell))
      .some((cell) => cell.x > firstValueX && isWord(cell)),
  );
};

const readLine = (line: IndexedLine, { sizes, hasEnergy }: NameWords): LineText => {
  const sizeCells = line.cells.filter((cell) => isSize(cell, sizes));
  const others = line.cells.filter((cell) => !sizeCells.includes(cell));
  const firstValue = others.findIndex(isValueCell);
  const words = others.slice(0, firstValue === -1 ? undefined : firstValue).filter(isWord);
  const size = sizeCells.length === 0 ? undefined : toLabel(joinCells(sizeCells));
  const { y } = line;
  if (size !== undefined || (words.length > 0 && hasEnergy(line))) {
    return { line, y, size, sizeCells, words, kind: "row" };
  }
  const isHeading = line.cells.some(
    ({ text }) => energyWord.test(toLabel(text)) && isOnlyNutrientName(toLabel(text)),
  );
  return { line, y, size, sizeCells, words, kind: isHeading ? "heading" : "text" };
};

const isSize = ({ text }: SourceCell, sizes: ReadonlySet<string>): boolean =>
  sizes.has(toLabel(text));

const isWord = (cell: SourceCell): boolean => !isValueCell(cell) && !isDash(cell);

const isRow = ({ kind }: LineText): boolean => kind === "row";

const createApartFinder = (texts: readonly LineText[]): ((text: LineText) => boolean) => {
  const pitches = texts.flatMap((text, index) => {
    const next = texts[index + 1];
    return next !== undefined && isRow(text) && isRow(next) ? [next.y - text.y] : [];
  });
  if (pitches.length === 0) return () => false;
  const distance = Math.max(...pitches);
  const rows = texts.filter(isRow);
  return ({ kind, y }) => kind === "text" && rows.every((row) => Math.abs(row.y - y) >= distance);
};

const splitAt = (
  texts: readonly LineText[],
  isBoundary: (text: LineText) => boolean,
): LineText[][] => {
  const parts: LineText[][] = [[]];
  for (const text of texts) {
    if (isBoundary(text)) parts.push([]);
    else parts.at(-1)?.push(text);
  }
  return parts;
};

export const readNames = (
  texts: readonly LineText[],
  itemNames: ReadonlySet<string>,
): readonly WrittenName[] => {
  const written = texts.flatMap((text) => readName(text, itemNames) ?? []);
  const wholeNames = new Set(written.map(({ label }) => label));
  const isWrapped = (label: string): boolean => itemNames.has(label) && !wholeNames.has(label);
  return written.reduce<readonly WrittenName[]>((names, name) => {
    const before = names.at(-1);
    if (before === undefined) return [name];
    if (name.kind === "note") {
      const noteLines = [...before.noteLines, ...name.lines];
      return [...names.slice(0, -1), { ...before, bottomWithNotes: name.bottom, noteLines }];
    }
    const label = before.label + name.label;
    if (isWrapped(label)) {
      const kind = before.kind === "item" && name.kind === "item" ? "ambiguous" : "wrapped";
      const lines = [...before.lines, ...name.lines];
      return [...names.slice(0, -1), { ...name, kind, label, lines, top: before.top }];
    }
    const mayContinue = name.kind === "item" && before.kind === "unlisted";
    return [...names, mayContinue ? { ...name, kind: "wrapped" } : name];
  }, []);
};

const readName = (
  { line, words }: LineText,
  itemNames: ReadonlySet<string>,
): WrittenName | undefined => {
  const [first] = words;
  if (first === undefined) return undefined;
  const itemCells = findItemCells(words, itemNames);
  const cells = itemCells ?? words;
  return {
    kind: itemCells !== undefined ? "item" : startsWithNoteMark(first) ? "note" : "unlisted",
    label: toLabel(joinCells(cells)),
    cells,
    otherWords: words.filter((cell) => !cells.includes(cell)).map(({ text }) => toLabel(text)),
    top: first.y,
    bottom: first.y,
    bottomWithNotes: first.y,
    lines: [line],
    noteLines: [],
  };
};

const startsWithNoteMark = ({ text }: SourceCell): boolean => /^[※*＊]/u.test(text);

const findItemCells = (
  words: readonly SourceCell[],
  itemNames: ReadonlySet<string>,
): readonly SourceCell[] | undefined =>
  words
    .flatMap((_, start) =>
      words.slice(start).map((_cell, length) => words.slice(start, start + length + 1)),
    )
    .find((cells) => itemNames.has(toLabel(joinCells(cells))));
