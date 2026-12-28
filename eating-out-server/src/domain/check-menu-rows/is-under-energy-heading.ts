import type { SourceCell } from "../source-page";
import type { IndexedLine } from "./index-lines";
import { listCellsAbove, overlapsHorizontally } from "./list-cells-above";

export const energyWord = /[(]?kcal[)]?|カロリー|エネルギー|熱量/u;

export const isUnderEnergyHeading = (line: IndexedLine, cell: SourceCell): boolean => {
  const [closest] = [
    findClosestNutritionHeading(
      listCellsAbove(line.page, cell, (above) => overlapsHorizontally(above, cell)),
    ),
    findClosestNutritionHeading(
      listCellsAbove(line.page, cell, (above) => isSlightlyOffColumn(above, cell, line)),
    ),
  ]
    .filter((heading) => heading !== undefined)
    .toSorted((a, b) => b.y - a.y);
  return closest !== undefined && energyWord.test(closest.text) && !isOnlyInKilojoules(closest);
};

type Heading = Pick<SourceCell, "text" | "y">;

const findClosestNutritionHeading = (cellsAbove: readonly SourceCell[]): Heading | undefined =>
  cellsAbove
    .map(({ y }, index) => ({
      y,
      text: cellsAbove
        .slice(index, index + maximumVerticalWordLength)
        .map(({ text }) => text)
        .join(""),
    }))
    .findLast(({ text }) => nutritionWord.test(text));

const isSlightlyOffColumn = (
  heading: SourceCell,
  cell: SourceCell,
  { cells }: IndexedLine,
): boolean => {
  const gap = measureGap(heading, cell);
  return (
    gap >= 0 &&
    gap < cell.height &&
    cells.every((other) => other === cell || measureGap(heading, other) > gap)
  );
};

const measureGap = (a: SourceCell, b: SourceCell): number =>
  Math.max(a.x, b.x) - Math.min(a.x + a.width, b.x + b.width);

const isOnlyInKilojoules = ({ text }: Heading): boolean =>
  text.includes("kj") && !text.includes("kcal");

const nutritionWord = new RegExp(
  [
    energyWord.source,
    "kj",
    "[(]m?g[)]",
    "[(]μg[)]",
    "たんぱく|タンパク|蛋白|たん白|protein",
    "脂質|脂肪|コレステロール|fat",
    "炭水化物|糖質|糖類|食物繊維|carbohydrate",
    "食塩|塩分|ナトリウム|sodium",
    "カリウム|カルシウム|マグネシウム|亜鉛|ビタミン|葉酸",
  ].join("|"),
  "u",
);

const maximumVerticalWordLength = 8;
