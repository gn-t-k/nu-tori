import type { SourceCell } from "../source-page";
import { isKnownSize } from "./compare-sizes";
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
  mayContinueSection: boolean;
  // 書き出し漏れの品名だけの行を、欄の名前と読んだかもしれない表
  mayMissNames: boolean;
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
  if (texts.length === 0) {
    return [
      { names: [], rows: [], isReadable: false, mayContinueSection: false, mayMissNames: true },
    ];
  }
  const isApart = createApartFinder(texts, itemNames);
  return splitAt(texts, ({ kind }) => kind === "heading")
    .flatMap((part) =>
      splitAt(part, isApart).map((section, index, sections) => ({
        names: readNames(section, itemNames),
        rows: section.filter(isRow),
        mayContinueSection: index > 0 && !startsWithName(section.find(isRow)),
        hasSections: sections.length > 1,
      })),
    )
    .filter(({ rows }) => rows.length > 0)
    .map(({ hasSections, ...table }) => ({
      ...table,
      mayMissNames: hasSections || table.names.length === 0,
      isReadable:
        !hasUnknownSize(table.rows) && !table.names.some(({ kind }) => kind === "ambiguous"),
    }));
};

const startsWithName = (row: LineText | undefined): boolean => {
  const [word] = row?.words ?? [];
  return word !== undefined && !startsWithNoteMark(word) && !isKnownSize(toLabel(word.text));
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
  const sizeInNote = hasEnergy(line) ? readSizeInNote({ words })?.size : undefined;
  const writtenSize = sizeCells.length > 0 ? joinCells(sizeCells) : sizeInNote;
  const size = writtenSize && toLabel(writtenSize);
  const { y } = line;
  if (size !== undefined || (words.length > 0 && hasEnergy(line))) {
    return { line, y, size, sizeCells, words, kind: "row" };
  }
  const isHeading = line.cells.some(
    ({ text }) => energyWord.test(toLabel(text)) && isOnlyNutrientName(toLabel(text)),
  );
  return { line, y, size, sizeCells, words, kind: isHeading ? "heading" : "text" };
};

export const readSizeInNote = ({
  words,
}: Pick<LineText, "words">): { before: string; size: string } | undefined => {
  const [, before = "", size] =
    /^[※*](.*[^\p{L}\p{N}()])?([\p{L}\p{N}()]+)[」』]?の場合$/u.exec(
      joinCells(words).normalize("NFKC"),
    ) ?? [];
  return size === undefined ? undefined : { before, size };
};

const isSize = ({ text }: SourceCell, sizes: ReadonlySet<string>): boolean =>
  sizes.has(toLabel(text));

const isWord = (cell: SourceCell): boolean => !isValueCell(cell) && !isDash(cell);

const isRow = ({ kind }: LineText): boolean => kind === "row";

const createApartFinder = (
  texts: readonly LineText[],
  itemNames: ReadonlySet<string>,
): ((text: LineText) => boolean) => {
  const pitches = texts.flatMap((text, index) => {
    const next = texts[index + 1];
    return next !== undefined && isRow(text) && isRow(next) ? [next.y - text.y] : [];
  });
  if (pitches.length === 0) return () => false;
  const distance = Math.max(...pitches);
  const rows = texts.filter(isRow);
  const itemLines = new Set(
    readNames(texts, itemNames)
      .filter(({ kind }) => kind !== "unlisted")
      .flatMap(({ lines }) => lines),
  );
  return (text) =>
    text.kind === "text" &&
    !itemLines.has(text.line) &&
    rows.every((row) => Math.abs(row.y - text.y) >= distance * unevenPitch);
};

// 行の間隔は、折り返した品名の行と重なると少し広がる
const unevenPitch = 0.85;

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
