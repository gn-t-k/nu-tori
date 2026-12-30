import { findBasicNutrient, readUnitAtEnd } from "./heading-words";
import { type Amount, type NutritionToken, readNutritionTokens } from "./read-nutrition-tokens";

// 主な栄養でないものの nutrient は、ページに書かれた名前のまま
export type NamedAmount = Amount & { name: string; nutrient: string };

// start と end は、ページの欄を読む順に数えた位置
export type NutritionBlock = { start: number; end: number; amounts: NamedAmount[] };

export const readNutritionBlocks = (
  lines: readonly { start: number; cells: readonly { text: string }[] }[],
  headings: readonly number[],
): NutritionBlock[] => {
  const tokens = lines.flatMap(({ start, cells }) =>
    readNutritionTokens(cells).flatMap((inCell, index) =>
      inCell.map((token) => ({ ...token, position: start + index })),
    ),
  );
  const blocks: NutritionBlock[] = [];
  for (const { start, end, amount } of splitIntoRuns(tokens).flatMap(pairInOrder)) {
    const block = blocks.at(-1);
    if (
      block === undefined ||
      block.amounts.some(
        ({ nutrient, value }) => nutrient === amount.nutrient && value !== amount.value,
      ) ||
      headings.some((position) => block.end < position && position <= end)
    ) {
      blocks.push({ start, end, amounts: [amount] });
    } else {
      block.end = end;
      block.amounts.push(amount);
    }
  }
  return blocks;
};

type PlacedToken = NutritionToken & { position: number };
type Run = {
  names: Extract<PlacedToken, { kind: "name" }>[];
  amounts: Extract<PlacedToken, { kind: "amount" }>[];
};

const splitIntoRuns = (tokens: readonly PlacedToken[]): Run[] => {
  const runs: Run[] = [];
  const startRun = (): Run => {
    const run: Run = { names: [], amounts: [] };
    runs.push(run);
    return run;
  };
  let run = startRun();
  for (const token of tokens) {
    if (token.kind === "break") {
      run = startRun();
    } else if (token.kind === "amount") {
      run.amounts.push(token);
    } else {
      if (run.amounts.length > 0 || isRepeated(token.name, run)) run = startRun();
      run.names.push(token);
    }
  }
  return runs;
};

const isRepeated = (name: string | undefined, { names }: Run): boolean =>
  name !== undefined &&
  names.some((other) => other.name !== undefined && toNutrient(other.name) === toNutrient(name));

const toNutrient = (name: string): string => findBasicNutrient(name) ?? name;

type PlacedAmount = { start: number; end: number; amount: NamedAmount };

const pairInOrder = ({ names, amounts }: Run): PlacedAmount[] => {
  const pairs = names.map((token, index) => ({ ...token, amount: amounts[index] }));
  const isAligned =
    names.length === amounts.length &&
    pairs.every(({ name, amount }) => isUnitPossible(name, amount?.amount));
  if (!isAligned) return amounts.flatMap(readLabeledByUnit);
  return pairs.flatMap(({ name, position, amount }) =>
    name === undefined || amount?.amount === undefined
      ? []
      : [
          {
            start: position,
            end: amount.position,
            amount: {
              name,
              nutrient: toNutrient(name),
              value: amount.amount.value,
              unit: amount.amount.unit || (readUnitAtEnd(name) ?? ""),
            },
          },
        ],
  );
};

const readLabeledByUnit = ({ amount, position }: Run["amounts"][number]): PlacedAmount[] =>
  amount?.unit === "kcal"
    ? [
        {
          start: position,
          end: position,
          amount: { ...amount, name: "kcal", nutrient: toNutrient("kcal") },
        },
      ]
    : [];

const isUnitPossible = (name: string | undefined, amount: Amount | undefined): boolean => {
  if (amount === undefined) return true;
  const nutrient = name === undefined ? undefined : findBasicNutrient(name);
  if (name === undefined || nutrient === undefined) return amount.unit !== "kcal";
  const units = ["", nutrient === "kcal" ? "kcal" : "g"];
  return [amount.unit, readUnitAtEnd(name) ?? ""].every((unit) => units.includes(unit));
};
