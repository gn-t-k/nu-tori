import type { IndexedLine } from "./index-lines";
import type { LineOwners } from "./list-owners-below-names";
import { singleLinePitch, toleratedOffsetInPitches } from "./measure-run";
import type { NameColumnLine, WrittenName } from "./read-name-column";

type OrderedLine = NameColumnLine & { order: number };
type NamedLine = OrderedLine & { name: WrittenName };
type Position = { nameIndex: number; valueIndex: number };
type Step = { from: Position; to: Position; owner: WrittenName; owned: readonly OrderedLine[] };

export const listOwnersAroundNames = (lines: readonly NameColumnLine[]): LineOwners | undefined => {
  const ordered = lines.map((line, order) => ({ ...line, order }));
  const names = ordered.flatMap((line) =>
    line.name === undefined ? [] : [{ ...line, name: line.name }],
  );
  const values = ordered.filter(({ hasValues }) => hasValues);
  const goal = { nameIndex: names.length, valueIndex: values.length };
  const steps = listReachableSteps((from) => listStepsFrom(from, names, values));
  const leadsToGoal = new Set([toKey(goal)]);
  const owners = new Map<IndexedLine, Set<WrittenName>>();
  for (const { from, to, owner, owned } of steps.toSorted((a, b) => sum(b.from) - sum(a.from))) {
    if (!leadsToGoal.has(toKey(to))) continue;
    leadsToGoal.add(toKey(from));
    for (const { line } of owned) owners.set(line, (owners.get(line) ?? new Set()).add(owner));
  }
  return leadsToGoal.has(toKey(start)) ? owners : undefined;
};

const start: Position = { nameIndex: 0, valueIndex: 0 };
const toKey = ({ nameIndex, valueIndex }: Position): string => `${nameIndex} ${valueIndex}`;
const sum = ({ nameIndex, valueIndex }: Position): number => nameIndex + valueIndex;

const listReachableSteps = (listNext: (from: Position) => readonly Step[]): Step[] => {
  const steps: Step[] = [];
  const reached = new Set([toKey(start)]);
  const waiting = [start];
  for (let from = waiting.pop(); from !== undefined; from = waiting.pop()) {
    for (const step of listNext(from)) {
      steps.push(step);
      if (reached.has(toKey(step.to))) continue;
      reached.add(toKey(step.to));
      waiting.push(step.to);
    }
  }
  return steps;
};

const listStepsFrom = (
  from: Position,
  names: readonly NamedLine[],
  values: readonly OrderedLine[],
): Step[] => {
  const { nameIndex, valueIndex } = from;
  const first = names[nameIndex];
  if (first === undefined) return [];
  const nextValueOrder = values[valueIndex]?.order ?? Infinity;
  const isApart = first.name.kind !== "item" && first.order <= nextValueOrder;
  const steps: Step[] = isApart
    ? [{ from, to: { nameIndex: nameIndex + 1, valueIndex }, owner: first.name, owned: [] }]
    : [];
  for (const block of listNameBlocks(names.slice(nameIndex, nameIndex + maximumBlockLength))) {
    const nextIndex = nameIndex + block.length;
    for (const owned of listGroups(values, valueIndex, names[nextIndex]?.order ?? Infinity)) {
      const nextValue = values[valueIndex + owned.length];
      const isBlockInside = (block.at(-1)?.order ?? 0) < (nextValue?.order ?? Infinity);
      const anchor = block.find(({ name }) => name.kind !== "note");
      if (isBlockInside && anchor !== undefined && isCentered(owned, anchor, block)) {
        const to = { nameIndex: nextIndex, valueIndex: valueIndex + owned.length };
        steps.push({ from, to, owner: anchor.name, owned });
      }
    }
  }
  return steps;
};

const maximumBlockLength = 6;

const listNameBlocks = (names: readonly NamedLine[]): NamedLine[][] => {
  const anchorIndex = names.findIndex(({ name }) => name.kind !== "note");
  if (anchorIndex === -1) return [];
  const isAnchorItem = names[anchorIndex]?.name.kind === "item";
  const nextName = names.findIndex(
    ({ name }, index) =>
      index > anchorIndex && (name.kind === "item" || (name.kind === "fragment" && isAnchorItem)),
  );
  const longest = names.slice(0, nextName === -1 ? undefined : nextName);
  return longest.slice(anchorIndex).map((_, index) => longest.slice(0, anchorIndex + index + 1));
};

const listGroups = (
  values: readonly OrderedLine[],
  from: number,
  nextNameOrder: number,
): OrderedLine[][] => {
  const sizes = new Set<string>();
  const groups: OrderedLine[][] = [];
  for (let end = from; end < values.length; end++) {
    const value = values[end];
    if (value === undefined || value.order >= nextNameOrder || sizes.has(value.size)) break;
    if (value.size !== "") sizes.add(value.size);
    groups.push(values.slice(from, end + 1));
  }
  return groups;
};

const isCentered = (
  owned: readonly OrderedLine[],
  anchor: NamedLine,
  block: readonly NamedLine[],
): boolean => {
  const top = owned[0]?.line ?? anchor.line;
  const bottom = owned.at(-1)?.line ?? anchor.line;
  const pitch =
    owned.length > 1 ? (bottom.y - top.y) / (owned.length - 1) : top.height * singleLinePitch;
  const middle = (top.y + bottom.y) / 2;
  const lastY = block.at(-1)?.line.y ?? anchor.line.y;
  const isWrittenTogether = block.every(
    ({ line }, index) => line.y - (block[index - 1]?.line.y ?? line.y) <= pitch * nextLineInPitches,
  );
  const above = owned.filter(({ order }) => order < anchor.order).length;
  const below = owned.filter(({ order }) => order > anchor.order).length;
  return (
    isWrittenTogether &&
    (above === below ||
      (anchor.hasValues && below === above + 1) ||
      [anchor.line.y, (anchor.line.y + lastY) / 2].some(
        (y) => Math.abs(y - middle) <= pitch * toleratedOffsetInPitches,
      ))
  );
};

const nextLineInPitches = 2;
