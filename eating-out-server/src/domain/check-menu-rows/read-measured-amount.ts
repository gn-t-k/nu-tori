import { normalizeName } from "../normalize-name";
import type { SourceCell } from "../source-page";
import type { HeadedCell } from "./create-column";
import type { IndexedLine } from "./index-lines";
import { overlapsHorizontally } from "./list-cells-above";
import { energyWord } from "./heading-words";

// 100g や 100ml あたりの値の見出し。isSize は、「100g・150g」のように、大きさの見出しとして並ぶもの
export type MeasuredAmount = { amount: string; isSize: boolean };

export const readMeasuredAmount = (
  { line, cell, heading }: HeadedCell,
  lines: readonly IndexedLine[],
): MeasuredAmount | undefined => {
  const pageLines = lines.filter(({ page }) => page === line.page);
  const firstNumberY = Math.min(
    ...pageLines.filter(({ y, hasNumberCell }) => y > heading.y && hasNumberCell).map(({ y }) => y),
  );
  const headingLines = pageLines.filter(({ y }) => y < firstNumberY);
  const [portion] = [...listLinesBeforePage(pageLines, lines), ...headingLines]
    .toReversed()
    .flatMap(({ cells }) => findPortionHeading(cells, cell) ?? []);
  return portion === "serving" ? undefined : portion;
};

const listLinesBeforePage = (
  [first]: readonly IndexedLine[],
  lines: readonly IndexedLine[],
): readonly IndexedLine[] => {
  const pageBefore = first && lines[first.index - 1]?.page;
  const linesBefore = lines.filter(({ page }) => page === pageBefore);
  return linesBefore.some(({ hasNumberCell }) => hasNumberCell)
    ? []
    : linesBefore.slice(-maximumTitleLines);
};

const maximumTitleLines = 3;

const findPortionHeading = (
  cells: readonly SourceCell[],
  below: SourceCell,
): MeasuredAmount | "serving" | undefined => {
  const portions = cells.flatMap((cell) => {
    const portion = readPortion(cell);
    return portion === undefined ? [] : [{ cell, portion }];
  });
  const above = cells.filter((cell) => overlapsHorizontally(cell, below));
  if (above.length > 0) return portions.find(({ cell }) => above.includes(cell))?.portion;
  const [nearest] = portions
    .filter(({ portion }) => portion === "serving" || !portion.isSize)
    .toSorted((a, b) => measureDistance(a.cell, below) - measureDistance(b.cell, below));
  return nearest?.portion;
};

const readPortion = ({ text }: SourceCell): MeasuredAmount | "serving" | undefined => {
  const written = normalizeName(text);
  if (written.length > maximumHeadingLength || /[※。、]/u.test(written)) return undefined;
  if (/(?<!\d)[1一](?:食|人前|個|杯|本|枚|皿|切|袋|パック|セット)/u.test(written)) return "serving";
  const [amount] = /(?<!\d)100(?:g|ml)/u.exec(written) ?? [];
  if (amount === undefined) return undefined;
  if (/100(?:g|ml)(?:あたり|当|中(?!盛)|につき)|\/100/u.test(written)) {
    return { amount, isSize: false };
  }
  const rest = written.replaceAll(new RegExp(energyWord, "gu"), "").replaceAll(/[()]/gu, "");
  return rest === amount ? { amount, isSize: true } : undefined;
};

const maximumHeadingLength = 20;

const measureDistance = (a: SourceCell, b: SourceCell): number =>
  Math.abs(a.x + a.width / 2 - (b.x + b.width / 2));
