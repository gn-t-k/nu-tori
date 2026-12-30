import { normalizeName } from "../normalize-name";
import { normalizeUnits } from "../normalize-units";
import type { SourceCell } from "../source-page";
import type { HeadedCell } from "./create-column";
import { energyWord } from "./heading-words";
import type { IndexedLine } from "./index-lines";
import { overlapsHorizontally } from "./list-cells-above";

// kind が size なのは、「100g・200g」のように、大きさの見出しとして並ぶもの
export type Portion = { kind: "serving" } | { kind: "per" | "size"; amount: string };

// PDF では「1食あたり」がまとまりの左端に置かれ、塩の列は隣の「100gあたり」に近い。同じまとまりの kcal のセルから近さを測る
export type PortionReader = (headed: HeadedCell, energyCell?: SourceCell) => Portion | undefined;

type HeadingLine = Pick<IndexedLine, "y" | "cells"> & { portions: PortionCell[] };
type PortionCell = { cell: SourceCell; portion: Portion };

export const createPortionReader = (lines: readonly IndexedLine[]): PortionReader => {
  const linesByPage = Map.groupBy(lines, ({ page }) => page);
  const headingsByPage = new Map(
    [...linesByPage].map(([page, pageLines]) => [page, pageLines.flatMap(toHeadingLine)]),
  );
  const pages = [...linesByPage.keys()];
  const titlesByPage = new Map(
    pages.map((page, index) => {
      const linesBefore = linesByPage.get(pages[index - 1] ?? page) ?? [];
      const isTextOnly = !linesBefore.some(({ hasNumberCell }) => hasNumberCell);
      return [
        page,
        index > 0 && isTextOnly ? linesBefore.slice(-maximumTitleLines).flatMap(toHeadingLine) : [],
      ];
    }),
  );
  return ({ line, cell, heading }, energyCell = cell) => {
    const titles = titlesByPage.get(line.page) ?? [];
    const headings = headingsByPage.get(line.page) ?? [];
    if (titles.length + headings.length === 0) return undefined;
    const firstNumberY =
      linesByPage
        .get(line.page)
        ?.find(({ y, hasNumberCell }) => y > heading.start.y && hasNumberCell)?.y ?? Infinity;
    return [...titles, ...headings.filter(({ y }) => y < firstNumberY)]
      .toReversed()
      .flatMap((headingLine) => findPortion(headingLine, cell, energyCell) ?? [])[0];
  };
};

const maximumTitleLines = 3;

const toHeadingLine = ({ y, cells }: IndexedLine): HeadingLine[] => {
  const portions = cells.flatMap((cell) => {
    const portion = readPortion(cell);
    return portion === undefined ? [] : [{ cell, portion }];
  });
  return portions.length === 0 ? [] : [{ y, cells, portions }];
};

const findPortion = (
  { cells, portions }: HeadingLine,
  below: SourceCell,
  energyCell: SourceCell,
): Portion | undefined => {
  const above = cells.filter((cell) => overlapsHorizontally(cell, below));
  if (above.length > 0) return portions.find(({ cell }) => above.includes(cell))?.portion;
  const [nearest] = portions
    .filter(({ portion }) => portion.kind !== "size")
    .toSorted((a, b) => measureDistance(a.cell, energyCell) - measureDistance(b.cell, energyCell));
  return nearest?.portion;
};

const readPortion = ({ text }: SourceCell): Portion | undefined => {
  const written = normalizePortion(text);
  if (isNote(written)) return undefined;
  if (/(?<!\d)[1一](?:食|人前|個|杯|本|枚|皿|切|袋|パック|セット)/u.test(written)) {
    return { kind: "serving" };
  }
  const [amount] = /(?<!\d)100(?:g|ml)/u.exec(written) ?? [];
  if (amount === undefined) return undefined;
  if (perAmount.test(written)) return { kind: "per", amount };
  const rest = written.replaceAll(new RegExp(energyWord, "gu"), "").replaceAll(/[()]/gu, "");
  return rest === amount ? { kind: "size", amount } : undefined;
};

export const isNotePer100 = (text: string): boolean =>
  isNote(normalizePortion(text)) && isPer100(text);

export const isPer100 = (text: string): boolean => perAmount.test(normalizePortion(text));

export const normalizePortion = (text: string): string =>
  normalizeName(normalizeUnits(text)).replaceAll("グラム", "g");

const perAmount = /(?<!\d)100(?:g|ml)(?:あたり|当|中(?!盛)|につき)|\/100(?:g|ml)/u;

const isNote = (written: string): boolean =>
  written.length > maximumHeadingLength || /[※。、]|です|ます/u.test(written);

const maximumHeadingLength = 20;

const measureDistance = (a: SourceCell, b: SourceCell): number =>
  Math.abs(a.x + a.width / 2 - (b.x + b.width / 2));
