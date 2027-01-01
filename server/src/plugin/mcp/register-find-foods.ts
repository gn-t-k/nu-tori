import type { McpServer } from "@modelcontextprotocol/server";
import { z } from "zod";
import { foodCompositionQueryRules } from "../../domain/food-composition/food-composition-query-rules";
import { formatFoodName } from "../../domain/food-composition/format-food-name";
import { loadFoodComposition } from "../../domain/food-composition/load-food-composition";
import { answerToolCall, succeedTool } from "./answer-tool-call";
import { describeTool } from "./describe-tool";
import { describeNutrition, nutritionSchema } from "./nutrition-content";
import type { ToolContext } from "./tool-context";

const maximumQueries = 20;
const candidatesPerQuery = 8;

const knownNutritionSchema = z.object({
  energy_kcal: nutritionSchema.shape.energy_kcal.nullable(),
  protein_g: nutritionSchema.shape.protein_g.nullable(),
  fat_g: nutritionSchema.shape.fat_g.nullable(),
  carbohydrate_g: nutritionSchema.shape.carbohydrate_g.nullable(),
});

const foundFoodsSchema = z.object({
  results: z.array(
    z.object({
      query: z.string(),
      foods: z
        .array(
          z.object({
            foodNumber: z.string(),
            name: z.string(),
            per100Grams: knownNutritionSchema.describe("可食部 100 g あたり。null は不明"),
          }),
        )
        .describe("合いそうな順の候補"),
    }),
  ),
});

export const registerFindFoods = (server: McpServer, context: ToolContext) =>
  server.registerTool(
    "find_foods",
    {
      ...describeTool("食品を探す", "read"),
      description: `日本食品標準成分表（八訂）から食品を探し、食品番号・名前・100 g あたりの栄養の候補を返す。
- 食事を record_meal で記録する前に、材料の食品番号を知るために使う。1食分の材料を、1回の呼び出しにまとめる。
- 市販品や店の商品の名前では見つからない。`,
      inputSchema: z.object({
        queries: z
          .array(z.string().min(1).max(100))
          .min(1)
          .max(maximumQueries)
          .describe(`材料ごとに1つの検索語。書き方:\n${foodCompositionQueryRules}`),
      }),
      outputSchema: foundFoodsSchema,
    },
    ({ queries }) =>
      answerToolCall(context, "find_foods", async () => {
        const found = { results: queries.map((query) => ({ query, foods: findFoods(query) })) };
        return succeedTool(found, found.results.map(describeResult).join("\n"));
      }),
  );

type FoundFoods = z.infer<typeof foundFoodsSchema>["results"][number];

const findFoods = (query: string): FoundFoods["foods"] =>
  loadFoodComposition()
    .findCandidates(query, candidatesPerQuery)
    .map(({ foodNumber, name, nutrients }) => ({
      foodNumber,
      name: formatFoodName(name),
      per100Grams: {
        energy_kcal: nutrients.energy_kcal ?? null,
        protein_g: nutrients.protein_g ?? null,
        fat_g: nutrients.fat_g ?? null,
        carbohydrate_g: nutrients.carbohydrate_g ?? null,
      },
    }));

const describeResult = ({ query, foods }: FoundFoods): string =>
  [
    `「${query}」の候補（100 g あたり）${foods.length === 0 ? ": なし" : ""}`,
    ...foods.map(
      ({ foodNumber, name, per100Grams }) =>
        `- ${foodNumber} ${name}: ${describeNutrition(per100Grams)}`,
    ),
  ].join("\n");
