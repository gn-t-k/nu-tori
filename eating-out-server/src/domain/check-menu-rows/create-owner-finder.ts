import type { SourcePage } from "../source-page";
import type { IndexedLine } from "./index-lines";
import { overlapsHorizontally } from "./list-cells-above";
import {
  fallingLayouts,
  listPossibleOwners,
  listRowsOfFirstItem,
  type Owner,
  risingLayouts,
  topLayouts,
} from "./list-possible-owners";
import type { RowOnLine } from "./place-rows";
import {
  type LineText,
  type NameTable,
  type NameWords,
  readLineTexts,
  readNames,
  readNameTables,
  readSizeInNote,
  type WrittenName,
} from "./read-name-tables";
import { toLabel } from "./to-label";

export type OwnerFinder = {
  findOwner: (placed: RowOnLine) => WrittenName | undefined;
  isOwnedByOthers: (placed: RowOnLine) => boolean;
};

// 品名の書かれていない行の、持ち主の品名を探す
export const createOwnerFinder = (
  linesByPage: ReadonlyMap<SourcePage, readonly IndexedLine[]>,
  words: NameWords,
): OwnerFinder => {
  const textsByPage = new Map(
    [...linesByPage].map(([page, lines]) => [page, readLineTexts(lines, words)]),
  );
  const namesByPage = new Map(
    [...textsByPage].map(([page, texts]) => [page, readNames(texts, words.itemNames)]),
  );
  const pages = [...textsByPage.values()].map((texts) => readNameTables(texts, words.itemNames));
  const tables = pages.flat();
  const isLinked = (above: NameTable, below: NameTable): boolean =>
    below.mayContinueSection ||
    pages.some((page, index) => page.at(-1) === above && pages[index + 1]?.[0] === below);
  const possibleOwners = listPossibleOwners(tables, isLinked);
  const orderedOwners = [risingLayouts, fallingLayouts, topLayouts].map((layouts) =>
    listPossibleOwners(tables, isLinked, layouts),
  );
  const sizes = new Map(tables.flatMap(({ rows }) => rows.map(({ line, size }) => [line, size])));
  const linesMaybeOfMissedName = new Set(
    tables
      .filter(({ mayContinueSection }) => mayContinueSection)
      .flatMap(({ names, rows }) =>
        listRowsOfFirstItem(rows)
          .filter(({ y }) => names.every(({ top }) => y < top))
          .map(({ line }) => line),
      ),
  );
  const linesNamedOnRows = new Set(
    tables
      .filter(({ names }) => names.every(({ lines }) => lines.some((line) => sizes.has(line))))
      .flatMap(({ rows }) => rows.map(({ line }) => line)),
  );
  const findOwnerInTable = ({ row, line }: RowOnLine): WrittenName | undefined => {
    if (row.size === null || toLabel(row.size) !== sizes.get(line)) return undefined;
    if (linesMaybeOfMissedName.has(line)) return undefined;
    const [rising, falling, top] = orderedOwners.map((owners) => owners.get(line));
    const risen = findOnly(rising);
    if (risen !== undefined && [falling, top].every((found) => !found || findOnly(found) === risen))
      return risen;
    const owner = findOnly(possibleOwners.get(line));
    if (owner === undefined) return undefined;
    const isAgreed = (found: ReadonlySet<Owner> | undefined): boolean =>
      found === undefined ||
      (found.has(owner) &&
        [...found].every((other) => other === owner || (!other && owner.noteLines.length > 0)));
    return isAgreed(rising) && isAgreed(falling) && (rising || linesNamedOnRows.has(line))
      ? owner
      : undefined;
  };
  const allTexts = [...textsByPage.values()].flat();
  const isItem = (text: LineText): boolean =>
    readNames([text], words.itemNames).some(({ kind }) => kind === "item");
  const isOnlyNote = (note: LineText): boolean => {
    const next = allTexts
      .slice(allTexts.indexOf(note) + 1)
      .find((text) => text.line.hasNumberCell || isItem(text));
    return next === undefined || isItem(next);
  };
  const findOwner = (placed: RowOnLine): WrittenName | undefined => {
    const { row, line } = placed;
    const texts = textsByPage.get(line.page) ?? [];
    const owner =
      findOwnerInTable(placed) ?? findNameAboveNote(placed, texts, words.itemNames, isOnlyNote);
    return owner?.kind === "item" &&
      owner.label === toLabel(row.name) &&
      owner.otherWords.every((word) => toLabel(row.section ?? "").includes(word))
      ? owner
      : undefined;
  };
  const isOwnedByOthers = ({ row, line }: RowOnLine): boolean => {
    const owners = [...(possibleOwners.get(line) ?? [undefined])];
    const ownCells = (namesByPage.get(line.page) ?? [])
      .filter(({ label }) => label === toLabel(row.name))
      .flatMap(({ cells }) => cells);
    return owners.every(
      (owner) =>
        owner !== undefined &&
        owner.label !== toLabel(row.name) &&
        owner.cells.some((cell) => ownCells.some((own) => overlapsHorizontally(cell, own))),
    );
  };
  return { findOwner, isOwnedByOthers };
};

const findOnly = (owners: ReadonlySet<Owner> | undefined) =>
  owners?.size === 1 ? [...owners][0] : undefined;

const findNameAboveNote = (
  { row, line }: RowOnLine,
  texts: readonly LineText[],
  itemNames: ReadonlySet<string>,
  isOnlyNote: (note: LineText) => boolean,
): WrittenName | undefined => {
  const index = texts.findIndex((text) => text.line === line);
  const [above, note] = [texts[index - 1], texts[index]];
  if (above?.kind !== "text" || note === undefined) return undefined;
  const isNoteOnRow =
    row.size === null
      ? isNoteOnlyOnSize(note, itemNames) && isOnlyNote(note)
      : toLabel(readSizeInNote(note)?.size ?? "") === toLabel(row.size);
  if (!isNoteOnRow) return undefined;
  return readNames(
    texts.slice(Math.max(index - 2, 0), index).filter(({ kind }) => kind !== "heading"),
    itemNames,
  ).at(-1);
};

const isNoteOnlyOnSize = (note: LineText, itemNames: ReadonlySet<string>): boolean => {
  const { before = "", size = "" } = readSizeInNote(note) ?? {};
  return (
    amountInNote.test(before) &&
    ![...itemNames].some((name) => toLabel(before).includes(name)) &&
    regularSize.test(toLabel(size))
  );
};

const regularSize = /^(?:並|普通)(?:盛り?|サイズ)?(?:\d+g)?$/u;

const amountInNote =
  /^(?:(?:(?:ソース|ルー|たれ|スープ|具|ご飯|ごはん|ライス|麺)[、・と]?)+の?量)?\s*[「『]?$/u;
