import type { IndexedLine } from "./index-lines";
import { measureRun, toleratedOffsetInPitches } from "./measure-run";
import type { NameTable, SizeRow, WrittenName } from "./read-name-tables";

type Owner = WrittenName | undefined;
export type PossibleOwners = ReadonlyMap<IndexedLine, ReadonlySet<Owner>>;

// 品名をどの高さにそろえた表かは書かれていないので、表のすべての行に合うそろえ方をどれも試し、持ち主になりうる品名を集める
export const listPossibleOwners = (
  tables: readonly NameTable[],
  mayContinue: (above: NameTable, below: NameTable) => boolean,
): PossibleOwners => {
  const possible = new Map<IndexedLine, Set<Owner>>();
  for (const layout of layouts) {
    for (const owners of readTables(tables, layout, mayContinue)) {
      for (const [line, found] of owners ?? []) {
        possible.set(line, new Set([...(possible.get(line) ?? []), ...found]));
      }
    }
  }
  return possible;
};

type Extent = { top: number; bottom: number };
type Layout = {
  includesNotes: boolean;
  isCentered: boolean;
  mayOrphan: Cut;
  findOffset: (name: Extent, rows: readonly number[]) => number;
};
type Cut = { head: boolean; tail: boolean };

const middleOf = ({ top, bottom }: Extent): number => (top + bottom) / 2;
const at = (ys: readonly number[], index: number): number => ys.at(index) ?? Number.NaN;

const layouts: readonly Layout[] = [
  {
    isCentered: false,
    mayOrphan: { head: true, tail: false },
    findOffset: ({ top }: Extent, ys: readonly number[]) => top - at(ys, 0),
  },
  {
    isCentered: false,
    mayOrphan: { head: false, tail: true },
    findOffset: ({ bottom }: Extent, ys: readonly number[]) => bottom - at(ys, -1),
  },
  ...[
    (ys: readonly number[]) => (at(ys, 0) + at(ys, -1)) / 2,
    (ys: readonly number[]) => at(ys, Math.floor((ys.length - 1) / 2)),
    (ys: readonly number[]) => at(ys, Math.ceil((ys.length - 1) / 2)),
  ].map((findMiddle) => ({
    isCentered: true,
    mayOrphan: { head: true, tail: true },
    findOffset: (name: Extent, ys: readonly number[]) => middleOf(name) - findMiddle(ys),
  })),
].flatMap((layout) => [false, true].map((includesNotes) => ({ ...layout, includesNotes })));

const readTables = (
  tables: readonly NameTable[],
  layout: Layout,
  mayContinue: (above: NameTable, below: NameTable) => boolean,
): (PossibleOwners | undefined)[] => {
  let cuts = tables.slice(1).map((below, index) => {
    const above = tables[index];
    return above !== undefined && mayContinue(above, below);
  });
  for (;;) {
    const read = tables.map((table, index) =>
      readOwners(table, layout, { head: cuts[index - 1] ?? false, tail: cuts[index] ?? false }),
    );
    const next = cuts.map(
      (cut, index) => cut && read[index] !== undefined && read[index + 1] !== undefined,
    );
    if (next.every((cut, index) => cut === cuts[index])) return read;
    cuts = next;
  }
};

const readOwners = (
  { names, rows, isReadable }: NameTable,
  layout: Layout,
  cut: Cut,
): PossibleOwners | undefined => {
  if (!isReadable) return new Map();
  const [first, ...rest] = rows;
  if (first === undefined) return undefined;
  const { pitch } = measureRun([first.line, ...rest.map(({ line }) => line)]);
  const mayOrphan = (count: number, side: keyof Cut): boolean =>
    count === 0 || (cut[side] && layout.mayOrphan[side]);
  let starts = [...rows.keys(), rows.length].filter((start) => mayOrphan(start, "head"));
  const steps = names.map((name, index) => {
    const isCut =
      layout.isCentered && ((cut.head && index === 0) || (cut.tail && index === names.length - 1));
    const groups = starts
      .flatMap((start) => listGroups(rows, start))
      .filter((group) => isCut || isAligned(name, group, layout, pitch));
    starts = [...new Set(groups.map(({ end }) => end))];
    return { name, groups };
  });
  const owners = new Map<IndexedLine, Set<Owner>>();
  const own = (owned: readonly SizeRow[], owner: Owner): void => {
    for (const { line } of owned) owners.set(line, (owners.get(line) ?? new Set()).add(owner));
  };
  let goals = new Set(starts.filter((start) => mayOrphan(rows.length - start, "tail")));
  own(rows.slice(Math.min(...goals)), undefined);
  for (const { name, groups } of steps.toReversed()) {
    const reached = groups.filter(({ end }) => goals.has(end));
    const isKnown = layout.isCentered || name.noteLines.length === 0;
    for (const { start, end } of reached) own(rows.slice(start, end), isKnown ? name : undefined);
    goals = new Set(reached.map(({ start }) => start));
  }
  own(rows.slice(0, Math.max(0, ...goals)), undefined);
  return goals.size > 0 ? owners : undefined;
};

type Group = { start: number; end: number; ys: readonly number[] };

const listGroups = (rows: readonly SizeRow[], start: number): Group[] => {
  const sizes = new Set<string | undefined>();
  const groups: Group[] = [];
  for (const [index, { size, y }] of rows.slice(start).entries()) {
    if (sizes.has(size)) break;
    sizes.add(size);
    groups.push({ start, end: start + index + 1, ys: [...(groups.at(-1)?.ys ?? []), y] });
  }
  return groups;
};

const isAligned = (
  { top, bottom, bottomWithNotes }: WrittenName,
  { ys }: Group,
  { includesNotes, findOffset }: Layout,
  pitch: number,
): boolean => {
  const name = { top, bottom: includesNotes ? bottomWithNotes : bottom };
  const offsets =
    ys.length > 1 ? [findOffset(name, ys)] : [findOffset(name, ys), middleOf(name) - at(ys, 0)];
  return offsets.some((offset) => Math.abs(offset) <= pitch * toleratedOffsetInPitches);
};
