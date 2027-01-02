import { R } from "@praha/byethrow";
import { vi } from "vitest";
import type { TokenUsage } from "../../domain/token-usage";
import type {
  EstimationProvider,
  IdentifiedDishes,
  IdentifiedWrittenMeals,
  IngredientMatchRequest,
  MatchedIngredients,
  MatchedShopItem,
} from "./estimation-provider";

type IdentifyDishesRequest = Parameters<EstimationProvider["identifyDishes"]>[0];

type IdentifyWrittenMealsRequest = Parameters<EstimationProvider["identifyWrittenMeals"]>[0];

type FakeReplies = {
  identifiedDishes: IdentifiedDishes | ((request: IdentifyDishesRequest) => IdentifiedDishes);
  identifyDishesUsage: TokenUsage;
  identifiedWrittenMeals:
    | IdentifiedWrittenMeals
    | ((request: IdentifyWrittenMealsRequest) => IdentifiedWrittenMeals);
  matchedShopItem: MatchedShopItem;
  matchShopItemUsage: TokenUsage;
  matchIngredients: (request: IngredientMatchRequest) => MatchedIngredients;
  matchIngredientsUsage: TokenUsage;
  replyAfter: Promise<void>;
};

export const mockEstimationProviderOk = (overrides?: Partial<FakeReplies>) => {
  const replies: FakeReplies = { ...defaultReplies, ...overrides };
  return {
    identifyDishes: vi.fn<EstimationProvider["identifyDishes"]>(async (request) => {
      await replies.replyAfter;
      return R.succeed({
        output:
          typeof replies.identifiedDishes === "function"
            ? replies.identifiedDishes(request)
            : replies.identifiedDishes,
        usage: replies.identifyDishesUsage,
      });
    }),
    identifyWrittenMeals: vi.fn<EstimationProvider["identifyWrittenMeals"]>(async (request) => {
      await replies.replyAfter;
      return R.succeed({
        output:
          typeof replies.identifiedWrittenMeals === "function"
            ? replies.identifiedWrittenMeals(request)
            : replies.identifiedWrittenMeals,
        usage: replies.identifyDishesUsage,
      });
    }),
    matchShopItem: vi.fn<EstimationProvider["matchShopItem"]>(async () =>
      R.succeed({ output: replies.matchedShopItem, usage: replies.matchShopItemUsage }),
    ),
    matchIngredients: vi.fn<EstimationProvider["matchIngredients"]>(async (request) =>
      R.succeed({
        output: replies.matchIngredients(request),
        usage: replies.matchIngredientsUsage,
      }),
    ),
  } satisfies EstimationProvider;
};

export const mockEstimationProviderError = (
  error: R.InferFailure<EstimationProvider["identifyDishes"]>,
  options: { failingCall: "identify_dishes" | "match_ingredients" } = {
    failingCall: "identify_dishes",
  },
): EstimationProvider => ({
  identifyDishes: async (request) =>
    options.failingCall === "identify_dishes"
      ? R.fail(error)
      : R.succeed({
          output: identifyDefaultDishes(request),
          usage: defaultReplies.identifyDishesUsage,
        }),
  identifyWrittenMeals: async (request) =>
    options.failingCall === "identify_dishes"
      ? R.fail(error)
      : R.succeed({
          output: identifyDefaultWrittenMeals(request),
          usage: defaultReplies.identifyDishesUsage,
        }),
  matchShopItem: async () => R.fail(error),
  matchIngredients: async () => R.fail(error),
});

const photoDishes: IdentifiedDishes = {
  dishes: [
    {
      name: "親子丼",
      quantity: 1,
      unit: "杯",
      ingredients: [
        {
          name: "鶏もも肉",
          quantity: 80,
          unit: "g",
          edibleGrams: 80,
          foodCompositionQuery: "にわとり 若どり もも 皮なし 焼き",
          nutritionLabel: undefined,
        },
        {
          name: "ご飯",
          quantity: 200,
          unit: "g",
          edibleGrams: 200,
          foodCompositionQuery: "ご飯",
          nutritionLabel: undefined,
        },
      ],
    },
    {
      name: "緑茶",
      quantity: 1,
      unit: "本",
      ingredients: [
        {
          name: "緑茶",
          quantity: 1,
          unit: "本",
          edibleGrams: 500,
          foodCompositionQuery: "せん茶 浸出液",
          nutritionLabel: {
            basisGrams: 100,
            basisGramsEstimated: false,
            nutrients: { energy_kcal: 0, protein_g: 0, salt_equivalent_g: 0.02 },
          },
        },
      ],
    },
  ],
};

const identifyDefaultDishes = (request: IdentifyDishesRequest): IdentifiedDishes => {
  const [first] = photoDishes.dishes;
  if (request.target.type === "meal" || first === undefined) {
    return photoDishes;
  }
  if (request.target.type === "ingredient") {
    const { dishName, name } = request.target.ingredient;
    return {
      dishes: [
        {
          name: dishName,
          quantity: 1,
          unit: "食",
          ingredients: [
            {
              name,
              quantity: 1,
              unit: "個",
              edibleGrams: 50,
              foodCompositionQuery: "鶏卵 全卵 ゆで",
              nutritionLabel: undefined,
            },
          ],
        },
      ],
    };
  }
  const { dish } = request.target;
  return {
    dishes: [
      {
        ...first,
        name: dish.name,
        quantity: dish.correctedQuantity?.value ?? first.quantity,
        unit: dish.correctedQuantity?.unit ?? first.unit,
      },
    ],
  };
};

const identifyDefaultWrittenMeals = (
  request: IdentifyWrittenMealsRequest,
): IdentifiedWrittenMeals => ({
  meals: [{ eatenAt: request.sentAt.localDateTime, dishes: photoDishes.dishes }],
});

const defaultReplies: FakeReplies = {
  identifiedDishes: identifyDefaultDishes,
  identifyDishesUsage: { type: "uncached", inputTokens: 1500, outputTokens: 400 },
  identifiedWrittenMeals: identifyDefaultWrittenMeals,
  matchedShopItem: { itemName: undefined },
  matchShopItemUsage: { type: "uncached", inputTokens: 900, outputTokens: 20 },
  matchIngredients: (request) => ({
    ingredients: request.ingredients.map(({ candidates }) => {
      const [first] = candidates;
      return first === undefined
        ? {
            source: "estimated",
            nutrients: {
              energy_kcal: 156,
              protein_g: 2.5,
              fat_g: 0.3,
              carbohydrate_g: 37.1,
              fiber_g: 1.5,
              salt_equivalent_g: 0,
            },
          }
        : { source: "food_composition", foodNumber: first.foodNumber };
    }),
  }),
  matchIngredientsUsage: { type: "uncached", inputTokens: 800, outputTokens: 200 },
  replyAfter: Promise.resolve(),
};
