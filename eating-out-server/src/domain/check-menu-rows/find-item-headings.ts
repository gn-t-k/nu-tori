import type { MenuRow } from "../menu-row";
import { normalizeUnits } from "../normalize-units";
import { createLabelMatcher } from "./create-label-matcher";
import { isSentence } from "./is-sentence";
import { toLabel } from "./to-label";

// titles は「一覧 > 見本丼」のような区切りの間、segments はそれをさらに括弧で分けたもの
export type PageCell = {
  text: string;
  label: string;
  titles: ReadonlySet<string>;
  segments: ReadonlySet<string>;
};

export type ItemHeadings = {
  names: readonly { position: number; name: string }[];
  sizes: readonly { position: number; name: string; size: string }[];
};

export const toPageCell = (text: string): PageCell => {
  const titles = normalizeUnits(text).split(titleSeparators);
  return {
    text,
    label: toLabel(text),
    titles: toLabels(titles),
    segments: toLabels([...titles, ...titles.flatMap((title) => title.split(/[()[\]【】]/u))]),
  };
};

const titleSeparators = /[|>]|\s[-–/]\s/u;

const toLabels = (texts: readonly string[]): ReadonlySet<string> =>
  new Set(texts.map(toLabel).filter((label) => label !== ""));

// 最初の欄は、ページの題。題は値の並ぶ順の外にあるので、本文に品名が無いときだけ見出しとみる
export const findItemHeadings = (
  rows: readonly MenuRow[],
  cells: readonly PageCell[],
): ItemHeadings => {
  const labels = createLabelMatcher(rows.map(({ name }) => name));
  const listPositions = (isFound: (cell: PageCell) => boolean): number[] =>
    cells.flatMap((cell, position) => (isFound(cell) ? [position] : []));
  // 品名だけの欄、括弧の付いた欄、品名を含む欄、品名を含む文の順に、あるものを見出しと見る
  const listNamePositions = (name: string): number[] => {
    const label = toLabel(name);
    const isMentioned = (cell: PageCell): boolean => labels.isOnLine(name, cell);
    const candidates = [
      ({ titles }: PageCell) => titles.has(label),
      createAloneFinder(name),
      (cell: PageCell) => isMentioned(cell) && !isSentence(cell.text),
      isMentioned,
    ].map(listPositions);
    const inBody = candidates.map((positions) => positions.filter((position) => position > 0));
    return [...inBody, ...candidates].find((positions) => positions.length > 0) ?? [];
  };
  return {
    names: [...new Set(rows.map(({ name }) => name))].flatMap((name) =>
      listNamePositions(name).map((position) => ({ position, name })),
    ),
    sizes: rows.flatMap(({ name, size }) =>
      size === null
        ? []
        : listPositions(createAloneFinder(size)).map((position) => ({
            position,
            name,
            size,
          })),
    ),
  };
};

type HeadedBlock = { start: number; end: number; isNamedInCell: boolean };

// 本文の品名が、品の値を書き終えたあとにしか出てこないページでは、題を品名の位置とみる。
// 本文の品名のあとに値があれば、前に並ぶ値は別の品のものかもしれないので、本文の位置のままにする
export const moveNamesToTitle = (
  { names, sizes }: ItemHeadings,
  title: PageCell | undefined,
  blocks: readonly HeadedBlock[],
): ItemHeadings => {
  const isInTitle = (name: string): boolean =>
    title !== undefined && (title.titles.has(toLabel(name)) || createAloneFinder(name)(title));
  const isAfterOwnBlocks = (name: string): boolean => {
    const own = names.filter((heading) => heading.name === name).map(({ position }) => position);
    const first = Math.min(...own);
    const before = blocks.filter(({ end }) => end < first);
    const isOwn = ({ start, end, isNamedInCell }: HeadedBlock): boolean =>
      own.includes(start) ||
      (!isNamedInCell &&
        !names.some(
          (other) => other.name !== name && first < other.position && other.position <= end,
        ));
    return (
      before.length > 0 &&
      before.every(({ isNamedInCell }) => !isNamedInCell) &&
      !blocks.slice(before.length).some(isOwn)
    );
  };
  const moved = new Set(
    names.map(({ name }) => name).filter((name) => isInTitle(name) && isAfterOwnBlocks(name)),
  );
  return {
    names: [
      ...[...moved].map((name) => ({ position: 0, name })),
      ...names.filter(({ name }) => !moved.has(name)),
    ],
    sizes,
  };
};

const createAloneFinder = (written: string): ((cell: PageCell) => boolean) => {
  const label = toLabel(written);
  const parts = splitSize(written);
  return ({ text, segments }) =>
    (segments.has(label) || parts.every((part) => segments.has(part))) && !isSentence(text);
};

// 「145g セット」のように、大きさの一部は品名の欄に書かれていてもよい
export const isSizeWritten = (
  size: string,
  { nameCell, cells }: { nameCell: PageCell | undefined; cells: readonly PageCell[] },
): boolean => {
  const isPartIn = (part: string, { label, segments }: PageCell): boolean =>
    part.length === 1 ? segments.has(part) : label.includes(part);
  const parts = splitSize(size).map((part) => ({
    isNearby: cells.some((cell) => isPartIn(part, cell)),
    isInName: nameCell !== undefined && isPartIn(part, nameCell),
  }));
  return (
    parts.some(({ isNearby }) => isNearby) &&
    parts.every(({ isNearby, isInName }) => isNearby || isInName)
  );
};

// 「温 並」と「並（温）」のように、書く順が違っても同じ大きさと見る
const splitSize = (size: string): string[] =>
  normalizeUnits(size)
    .split(/[\s()[\]・/、,]+/u)
    .map(toLabel)
    .filter((label) => label !== "");
