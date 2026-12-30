import { compareSizes } from "./compare-sizes";
import type { IndexedLine } from "./index-lines";
import { measureRun, toleratedOffsetInPitches } from "./measure-run";
import type { NameTable, SizeRow, WrittenName } from "./read-name-tables";

export type Owner = WrittenName | undefined;
export type PossibleOwners = ReadonlyMap<IndexedLine, ReadonlySet<Owner>>;

// 品名をどの高さにそろえた表かは書かれていないので、表のすべての行に合うそろえ方をどれも試し、持ち主になりうる品名を集める
export const listPossibleOwners = (
  tables: readonly NameTable[],
  isLinked: (above: NameTable, below: NameTable) => boolean,
  tried: readonly Layout[] = layouts,
): PossibleOwners => {
  const readEach = (unread: ReadonlySet<NameTable>): PossibleOwners => {
    const possible = new Map<IndexedLine, Set<Owner>>();
    for (const layout of tried) {
      for (const owners of readTables(tables, layout, isLinked, unread)) {
        for (const [line, found] of owners ?? []) {
          possible.set(line, new Set([...(possible.get(line) ?? []), ...found]));
        }
      }
    }
    return possible;
  };
  // どのそろえ方にも合わない表は隣のページの持ち主を狭める証拠にならないので、つながるものとして読み直す
  const readable = readEach(new Set());
  return readEach(
    new Set(tables.filter(({ rows }) => rows.some(({ line }) => !readable.has(line)))),
  );
};

type SizeOrder = "rising" | "falling";

const mayFollow = (above: SizeRow, below: SizeRow, order: SizeOrder | undefined): boolean => {
  const rise = compareSizes(below.size, above.size);
  return order === undefined || Number.isNaN(rise) || (order === "rising" ? rise > 0 : rise < 0);
};

type Extent = { top: number; bottom: number };
type Layout = {
  includesNotes: boolean;
  isCentered: boolean;
  mayOrphan: Cut;
  findOffset: (name: Extent, rows: readonly number[]) => number;
  order?: SizeOrder;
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

// 大きさの順で品の境目が決まるときは、品名がまとまりのどの高さにあってもよい
const anywhere: Layout = {
  includesNotes: false,
  isCentered: true,
  mayOrphan: { head: true, tail: true },
  findOffset: ({ top, bottom }, ys) => Math.max(0, at(ys, 0) - bottom, top - at(ys, -1)),
};

export const topLayouts = layouts.slice(0, 2);
export const risingLayouts: readonly Layout[] = [{ ...anywhere, order: "rising" }];
export const fallingLayouts: readonly Layout[] = [{ ...anywhere, order: "falling" }];

const readTables = (
  tables: readonly NameTable[],
  layout: Layout,
  isLinked: (above: NameTable, below: NameTable) => boolean,
  unread: ReadonlySet<NameTable>,
): (PossibleOwners | undefined)[] => {
  const isUnread = (table: NameTable | undefined): boolean =>
    table !== undefined && unread.has(table);
  let cuts: readonly PageCut[] = tables.slice(1).map((below, index) => {
    const above = tables[index];
    const [last, first] = [above?.rows.at(-1), below.rows[0]];
    const isCut =
      above !== undefined &&
      isLinked(above, below) &&
      (!last || !first || mayFollow(last, first, layout.order));
    return { isCut, mayOrphan: isCut };
  });
  for (;;) {
    const read = tables.map((table, index) =>
      readOwners(
        table,
        layout,
        { head: cuts[index - 1]?.isCut ?? false, tail: cuts[index]?.isCut ?? false },
        cuts[index]?.mayOrphan ?? false,
      ),
    );
    const next = cuts.map((cut, index) => {
      const isCut =
        cut.isCut &&
        [index, index + 1].every((side) => read[side] !== undefined || isUnread(tables[side]));
      const below = tables[index + 1];
      const head = below?.rows[0] && read[index + 1]?.get(below.rows[0].line);
      const isHeadUnowned =
        !isUnread(below) && !below?.mayMissNames && head?.size === 1 && head.has(undefined);
      return { isCut, mayOrphan: isCut && cut.mayOrphan && !isHeadUnowned };
    });
    if (countOpen(next) === countOpen(cuts)) return read;
    cuts = next;
  }
};

type PageCut = { isCut: boolean; mayOrphan: boolean };

const countOpen = (cuts: readonly PageCut[]): number =>
  cuts.flatMap(({ isCut, mayOrphan }) => [isCut, mayOrphan]).filter(Boolean).length;

const readOwners = (
  { names, rows, isReadable }: NameTable,
  layout: Layout,
  cut: Cut,
  mayOrphanAtTail: boolean,
): PossibleOwners | undefined => {
  if (!isReadable) return new Map();
  const [first, ...rest] = rows;
  if (first === undefined) return undefined;
  const { pitch } = measureRun([first.line, ...rest.map(({ line }) => line)]);
  const mayOrphan = (from: number, to: number, side: keyof Cut): boolean =>
    from === to ||
    ((side === "head" ? cut.head : mayOrphanAtTail) &&
      layout.mayOrphan[side] &&
      listGroups(rows, from, layout.order).some(({ end }) => end === to));
  let starts = [...rows.keys(), rows.length].filter((start) => mayOrphan(0, start, "head"));
  const steps = names.map((name, index) => {
    const isCut =
      layout.isCentered && ((cut.head && index === 0) || (cut.tail && index === names.length - 1));
    const groups = starts
      .flatMap((start) => listGroups(rows, start, layout.order))
      .filter(
        (group) => (isCut && layout.order === undefined) || isAligned(name, group, layout, pitch),
      );
    starts = [...new Set(groups.map(({ end }) => end))];
    return { name, groups };
  });
  const owners = new Map<IndexedLine, Set<Owner>>();
  const own = (owned: readonly SizeRow[], owner: Owner): void => {
    for (const { line } of owned) owners.set(line, (owners.get(line) ?? new Set()).add(owner));
  };
  let goals = new Set(starts.filter((start) => mayOrphan(start, rows.length, "tail")));
  own(rows.slice(Math.min(...goals)), undefined);
  for (const { name, groups } of steps.toReversed()) {
    const reached = groups.filter(({ end }) => goals.has(end));
    const isKnown =
      name.noteLines.length === 0 || (layout.isCentered && layout.order === undefined);
    for (const { start, end } of reached) {
      own(rows.slice(start, end), name);
      if (!isKnown) own(rows.slice(start, end), undefined);
    }
    goals = new Set(reached.map(({ start }) => start));
  }
  own(rows.slice(0, Math.max(0, ...goals)), undefined);
  return goals.size > 0 ? owners : undefined;
};

type Group = { start: number; end: number; ys: readonly number[] };

const listGroups = (
  rows: readonly SizeRow[],
  start: number,
  order: SizeOrder | undefined,
): Group[] => {
  const sizes = new Set<string | undefined>();
  const groups: Group[] = [];
  for (const [index, row] of rows.slice(start).entries()) {
    const above = rows[start + index - 1];
    const isApart = index > 0 && above !== undefined && !mayFollow(above, row, order);
    if (sizes.has(row.size) || isApart) break;
    sizes.add(row.size);
    groups.push({ start, end: start + index + 1, ys: [...(groups.at(-1)?.ys ?? []), row.y] });
  }
  return groups;
};

export const listRowsOfFirstItem = (rows: readonly SizeRow[]): readonly SizeRow[] =>
  rows.slice(
    0,
    Math.max(...(["rising", "falling"] as const).map((order) => listGroups(rows, 0, order).length)),
  );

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
