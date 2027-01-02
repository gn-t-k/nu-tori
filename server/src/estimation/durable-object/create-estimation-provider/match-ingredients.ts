import type Anthropic from "@anthropic-ai/sdk";
import { R } from "@praha/byethrow";
import { z } from "zod";
import { foodCompositionMatchRule } from "../../../domain/food-composition/food-composition-match-rule";
import { formatFoodName } from "../../../domain/food-composition/format-food-name";
import type {
  EstimationProvider,
  EstimationProviderReply,
  IngredientMatch,
  IngredientMatchRequest,
  MatchedIngredients,
} from "../../domain/estimation-provider";
import { LlmCallInvalidResponseError } from "../../../domain/llm-call-invalid-response-error";
import { requestStructuredOutput } from "./request-structured-output";

export const matchIngredients = (
  client: Anthropic,
  userId: string,
  request: IngredientMatchRequest,
  signal: AbortSignal,
): R.ResultAsync<
  EstimationProviderReply<MatchedIngredients>,
  R.InferFailure<EstimationProvider["matchIngredients"]>
> =>
  R.pipe(
    requestStructuredOutput(
      client,
      {
        model: "claude-sonnet-5",
        system,
        content: [{ type: "text", text: describeIngredients(request) }],
        schema: matchedIngredientsSchema,
        userId,
        timeLimitMs: 60_000,
      },
      signal,
    ),
    R.andThen(({ output, usage }) => {
      const matches = output.ingredients.map(toIngredientMatch);
      const ingredients = matches.filter((match) => match !== undefined);
      return ingredients.length === matches.length
        ? R.succeed({ output: { ingredients }, usage })
        : R.fail(new LlmCallInvalidResponseError({ usage }));
    }),
  );

const matchedIngredientsSchema = z.object({
  ingredients: z.array(
    z.object({
      foodNumber: z.string().nullable(),
      estimatedNutrients: z
        .object({
          energy_kcal: z.number(),
          protein_g: z.number(),
          fat_g: z.number(),
          carbohydrate_g: z.number(),
          fiber_g: z.number(),
          salt_equivalent_g: z.number(),
        })
        .nullable(),
    }),
  ),
});

const toIngredientMatch = ({
  foodNumber,
  estimatedNutrients,
}: z.output<typeof matchedIngredientsSchema>["ingredients"][number]):
  | IngredientMatch
  | undefined => {
  if (foodNumber !== null) {
    return { source: "food_composition", foodNumber };
  }
  return estimatedNutrients === null
    ? undefined
    : { source: "estimated", nutrients: estimatedNutrients };
};

// 成分表の食品名は階層を全角スペースでつなぐので、読みやすいよう半角にする
const describeIngredients = ({ ingredients }: IngredientMatchRequest): string =>
  ingredients
    .map(({ name, foodCompositionQuery, candidates }, index) =>
      [
        `材料 ${index + 1}: ${name}`,
        `成分表を引く語: ${foodCompositionQuery}`,
        candidates.length === 0
          ? "候補: なし"
          : [
              "候補（食品番号 食品名）:",
              ...candidates.map(
                (candidate) => `- ${candidate.foodNumber} ${formatFoodName(candidate.name)}`,
              ),
            ].join("\n"),
      ].join("\n"),
    )
    .join("\n\n");

const system = `あなたは、材料ごとに、日本食品標準成分表（八訂）の食品を選ぶ。

## 入力
材料の一覧。材料ごとに、名前、成分表を引く語、成分表から探した候補（食品番号と食品名）がある。

## 答え方
- 材料と同じ並び・同じ数で、材料ごとに1つ答える。
- ${foodCompositionMatchRule}
- 合うものが無い、または候補が無いときは、foodNumber を null にし、estimatedNutrients に可食部 100 g あたりの次の栄養を、一般的な値で推定して答える。energy_kcal（kcal）、protein_g（g）、fat_g（g）、carbohydrate_g（g）、fiber_g（g）、salt_equivalent_g（g）。
- 食品番号を選んだときは、estimatedNutrients を null にする。`;
