import { match, P } from "ts-pattern";
import acceptedRanges from "../../../../shared/accepted-ranges.json";
import type { ReadMealProblem } from "../domain/read-meal-unacceptable-error";
import { describeRecordedAtProblem } from "./local-date-time-schema";

export const describeReadMealProblem = (problem: ReadMealProblem): string =>
  `${describePlace(problem)}${describeFix(problem)}`;

const describePlace = (problem: ReadMealProblem): string =>
  match(problem)
    .with(
      { ingredientIndex: P.number },
      ({ dishIndex, dishName, ingredientIndex, ingredientName }) =>
        `料理${dishIndex + 1}「${dishName}」の材料${ingredientIndex + 1}「${ingredientName}」: `,
    )
    .with(
      { dishIndex: P.number },
      ({ dishIndex, dishName }) => `料理${dishIndex + 1}「${dishName}」: `,
    )
    .with({ type: P.union("eaten_at_unacceptable", "dish_count_out_of_range") }, () => "")
    .exhaustive();

const describeFix = (problem: ReadMealProblem): string =>
  match(problem)
    .with(
      { type: "eaten_at_unacceptable" },
      ({ problem: eatenAt }) => `eatenAt は、${describeRecordedAtProblem(eatenAt)}`,
    )
    .with(
      { type: "dish_count_out_of_range" },
      () => `dishes は ${describeRange("usualDishMealDishCount")} 件にする。`,
    )
    .with(
      { type: "dish_name_out_of_range" },
      () => `name は ${describeRange("dishNameTrimmedLength")} 文字にする。`,
    )
    .with({ type: "dish_quantity_out_of_range" }, () => "quantity は 0 より大きい数にする。")
    .with(
      { type: "dish_unit_out_of_range" },
      () => `unit は ${describeRange("ingredientUnitTrimmedLength")} 文字にする。`,
    )
    .with(
      { type: "ingredient_count_out_of_range" },
      () => `ingredients は ${describeRange("readDishIngredientCount")} 件にする。`,
    )
    .with(
      { type: "ingredient_name_out_of_range" },
      () => `name は ${describeRange("ingredientNameTrimmedLength")} 文字にする。`,
    )
    .with({ type: "ingredient_grams_out_of_range" }, () => `grams は ${gramsRange}にする。`)
    .with(
      { type: "label_basis_grams_out_of_range" },
      () => `basisGrams は、表示の値が何 g 分かを、${gramsRange}で書く。`,
    )
    .with({ type: "nutrients_missing" }, () => "栄養の値を1つ以上書く。")
    .with(
      { type: "food_number_not_found" },
      ({ foodNumber }) =>
        `食品番号 ${foodNumber} は成分表に無い。find_foods が返した番号を使う。合う食品が無ければ estimated にする。`,
    )
    .with(
      { type: "nutrients_impossible" },
      ({ nutrients }) =>
        `${nutrients.join("、")} が、その重さの食べ物ではありえない値になっている。0 以上か、何 g 分の値かを確かめて直す。`,
    )
    .exhaustive();

const gramsRange = `0 より大きく ${acceptedRanges.readFoodGrams.maximum} 以下の数`;

const describeRange = (
  range:
    | "usualDishMealDishCount"
    | "readDishIngredientCount"
    | "dishNameTrimmedLength"
    | "ingredientNameTrimmedLength"
    | "ingredientUnitTrimmedLength",
): string => `${acceptedRanges[range].minimum}〜${acceptedRanges[range].maximum}`;
