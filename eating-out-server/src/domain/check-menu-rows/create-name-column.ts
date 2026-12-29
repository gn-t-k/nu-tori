import type { MenuRow } from "../menu-row";
import type { SourcePage } from "../source-page";
import type { LabelMatcher } from "./create-label-matcher";
import type { IndexedLine } from "./index-lines";
import { listOwnersAroundNames } from "./list-owners-around-names";
import { isNotedValue, type LineOwners, listOwnersBelowNames } from "./list-owners-below-names";
import type { RowOnLine } from "./place-rows";
import {
  listLeadingCells,
  type NameColumnLine,
  type NameColumnWords,
  readNameColumn,
  type WrittenName,
} from "./read-name-column";
import { toLabel } from "./to-label";

export type NameColumn = {
  findCarriedName: (placed: RowOnLine) => WrittenName | undefined;
  isLineOfAnotherName: (placed: RowOnLine) => boolean;
};

export const createNameColumn = (
  linesByPage: ReadonlyMap<SourcePage, readonly IndexedLine[]>,
  words: NameColumnWords & { sizeLabels: LabelMatcher },
): NameColumn => {
  const knownPages = new Map<SourcePage, NamedPage | undefined>();
  const readPage = (page: SourcePage): NamedPage | undefined => {
    if (!knownPages.has(page)) {
      knownPages.set(page, namePage(readNameColumn(linesByPage.get(page) ?? [], words)));
    }
    return knownPages.get(page);
  };
  return {
    findCarriedName: ({ row, line }) => {
      const page = readPage(line.page);
      const owned = page && findOwnedLine(page, line);
      if (owned === undefined) return undefined;
      const isSizeWritten = row.size !== null && words.sizeLabels.isOnLine(row.size, line);
      return owned.owner.label === toLabel(row.name) &&
        (owned.isNoted || isSizeWritten) &&
        !hasTextOutsideRow(row, owned, words)
        ? owned.owner
        : undefined;
    },
    isLineOfAnotherName: ({ row, line }) => {
      const page = readPage(line.page);
      if (page === undefined) return false;
      const name = toLabel(row.name);
      const owner = findOwnedLine(page, line)?.owner.label;
      const written = page.lines[page.positions.get(line) ?? -1]?.name?.label;
      return page.names.has(name)
        ? (owner !== undefined && owner !== name) ||
            (written !== undefined && written !== name && name.includes(written))
        : owner !== undefined && !name.includes(owner);
    },
  };
};

type NamedPage = {
  lines: readonly NameColumnLine[];
  positions: ReadonlyMap<IndexedLine, number>;
  names: ReadonlySet<string>;
  layouts: readonly LineOwners[];
};
type OwnedLine = NameColumnLine & { owner: WrittenName; isNoted: boolean };

const namePage = (lines: readonly NameColumnLine[] | undefined): NamedPage | undefined =>
  lines && {
    lines,
    positions: new Map(lines.map(({ line }, index) => [line, index])),
    names: new Set(lines.flatMap(({ name }) => (name?.kind === "item" ? [name.label] : []))),
    layouts: splitAt(lines, ({ name }) => name?.kind === "heading").flatMap(listLayouts),
  };

const listLayouts = (lines: readonly NameColumnLine[]): LineOwners[] => {
  const below = listOwnersBelowNames(lines);
  const aroundAll = listOwnersAroundNames(lines);
  const around =
    aroundAll === undefined
      ? splitAt(lines, isTextOnly).flatMap((part) => listOwnersAroundNames(part) ?? [])
      : [aroundAll];
  const isBelowPlausible = below !== undefined && !(aroundAll !== undefined && below.repeatsSize);
  return isBelowPlausible ? [below.owners, ...around] : around;
};

const isTextOnly = ({ hasValues, name }: NameColumnLine): boolean =>
  !hasValues && (name?.kind === "other" || name?.kind === "fragment");

const splitAt = (
  lines: readonly NameColumnLine[],
  isBoundary: (line: NameColumnLine) => boolean,
): NameColumnLine[][] => {
  const parts: NameColumnLine[][] = [[]];
  for (const line of lines) {
    if (isBoundary(line)) parts.push([]);
    else parts.at(-1)?.push(line);
  }
  return parts;
};

const findOwnedLine = (
  { lines, positions, layouts }: NamedPage,
  line: IndexedLine,
): OwnedLine | undefined => {
  const index = positions.get(line) ?? -1;
  const written = lines[index];
  if (written === undefined) return undefined;
  if (written.name?.kind === "item") return { ...written, owner: written.name, isNoted: false };
  const above = lines[index - 1];
  if (isNotedValue(written) && above?.hasValues === false && above.name?.kind === "item") {
    return { ...written, owner: above.name, isNoted: true };
  }
  const [owner, ...others] = new Set(layouts.flatMap((layout) => [...(layout.get(line) ?? [])]));
  return owner?.kind === "item" && others.length === 0
    ? { ...written, owner, isNoted: false }
    : undefined;
};

const hasTextOutsideRow = (
  { size, section }: MenuRow,
  { line, name }: NameColumnLine,
  { sizes }: NameColumnWords,
): boolean => {
  const own = [size ?? "", section ?? ""].map(toLabel);
  const noteCells = name?.kind === "note" ? name.cells : [];
  return listLeadingCells(line, sizes).some(
    (cell) => !noteCells.includes(cell) && !own.some((label) => label.includes(toLabel(cell.text))),
  );
};
