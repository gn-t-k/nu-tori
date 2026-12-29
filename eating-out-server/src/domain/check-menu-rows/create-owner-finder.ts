import type { MenuRow } from "../menu-row";
import type { SourcePage } from "../source-page";
import { type IndexedLine, joinCells } from "./index-lines";
import { overlapsHorizontally } from "./list-cells-above";
import { listPossibleOwners } from "./list-possible-owners";
import type { RowOnLine } from "./place-rows";
import {
  type LineText,
  type NameWords,
  readLineTexts,
  readNames,
  readNameTables,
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
  const possibleOwners = listPossibleOwners(tables, (above, below) =>
    pages.some((page, index) => page.at(-1) === above && pages[index + 1]?.[0] === below),
  );
  const sizes = new Map(tables.flatMap(({ rows }) => rows.map(({ line, size }) => [line, size])));
  const findOwnerInTable = ({ row, line }: RowOnLine): WrittenName | undefined => {
    const [owner, ...others] = possibleOwners.get(line) ?? [];
    return others.length === 0 && row.size !== null && toLabel(row.size) === sizes.get(line)
      ? owner
      : undefined;
  };
  const findOwner = (placed: RowOnLine): WrittenName | undefined => {
    const { row, line } = placed;
    const texts = textsByPage.get(line.page) ?? [];
    const owner = findOwnerInTable(placed) ?? findNameAboveNote(placed, texts, words.itemNames);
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

const findNameAboveNote = (
  { row, line }: RowOnLine,
  texts: readonly LineText[],
  itemNames: ReadonlySet<string>,
): WrittenName | undefined => {
  const index = texts.findIndex((text) => text.line === line);
  const [above, note] = [texts[index - 1], texts[index]];
  if (above?.kind !== "text" || note === undefined || !isNoteOnSize(note, row)) return undefined;
  return readNames(
    texts.slice(Math.max(index - 2, 0), index).filter(({ kind }) => kind !== "heading"),
    itemNames,
  ).at(-1);
};

const isNoteOnSize = ({ words }: LineText, { size }: MenuRow): boolean => {
  const [, written] =
    /^[※*](?:.*[^\p{L}\p{N}()])?([\p{L}\p{N}()]+)[」』]?の場合$/u.exec(
      joinCells(words).normalize("NFKC"),
    ) ?? [];
  return written !== undefined && size !== null && toLabel(written) === toLabel(size);
};
