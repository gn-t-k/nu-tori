import type { DayOfWeek } from "../../domain/day-of-week";
import type { TokenUsage } from "../../domain/token-usage";
import type { R } from "@praha/byethrow";
import type { NutrientName } from "../../domain/food-composition/nutrient-name";
import type { LlmCallBadRequestError } from "../../domain/llm-call-bad-request-error";
import type { LlmCallError } from "../../domain/llm-call-error";
import type { LlmCallInvalidResponseError } from "../../domain/llm-call-invalid-response-error";
import type { LlmCallTimedOutError } from "../../domain/llm-call-timed-out-error";
import type { IngredientAddition } from "./ingredient-addition";

export type EstimationProvider = {
  identifyDishes: (
    request: {
      photos: readonly ArrayBuffer[];
      target: IdentificationTarget;
      personalNotes: readonly string[];
    },
    signal: AbortSignal,
  ) => R.ResultAsync<
    EstimationProviderReply<IdentifiedDishes>,
    LlmCallError | LlmCallBadRequestError | LlmCallTimedOutError | LlmCallInvalidResponseError
  >;
  identifyWrittenMeals: (
    request: WrittenMealsRequest,
    signal: AbortSignal,
  ) => R.ResultAsync<
    EstimationProviderReply<IdentifiedWrittenMeals>,
    LlmCallError | LlmCallBadRequestError | LlmCallTimedOutError | LlmCallInvalidResponseError
  >;
  matchShopItem: (
    request: ShopItemMatchRequest,
    signal: AbortSignal,
  ) => R.ResultAsync<
    EstimationProviderReply<MatchedShopItem>,
    LlmCallError | LlmCallBadRequestError | LlmCallTimedOutError | LlmCallInvalidResponseError
  >;
  matchIngredients: (
    request: IngredientMatchRequest,
    signal: AbortSignal,
  ) => R.ResultAsync<
    EstimationProviderReply<MatchedIngredients>,
    LlmCallError | LlmCallBadRequestError | LlmCallTimedOutError | LlmCallInvalidResponseError
  >;
};

export type IdentificationTarget =
  | { type: "meal"; caption: MealCaption | undefined }
  | { type: "dish"; dish: DishToReestimate }
  | { type: "ingredient"; ingredient: IngredientToEstimate };

export type IngredientToEstimate = { dishName: string } & IngredientAddition;

// mealEatenAts の並びは、送ったときの食べた時刻で決める。直した時刻で並べ直すと、推定し終えた食事と番が入れ替わり、1番目が2つになる
// isForOneMeal は、送ったときに1つの食事だけに添えたか。ほかの食事が消えると、split が無くても false になる
export type MealCaption = {
  body: string;
  isForOneMeal: boolean;
  split: { mealEatenAts: readonly LocalDateTime[]; thisMealIndex: number } | undefined;
};

export type DishToReestimate = {
  name: string;
  separatelyRecordedIngredients: readonly { name: string; quantity: number; unit: string }[];
  correctedIngredients: readonly { name: string; quantity: number; unit: string }[];
  correctedQuantity: { value: number; unit: string } | undefined;
};

// 日時と曜日は、推定する時点でなく送った時刻の、送ったときのタイムゾーンでのもの（#419 の「文章の食事」）
export type WrittenMealsRequest = {
  body: string;
  sentAt: { localDateTime: LocalDateTime; dayOfWeek: DayOfWeek };
  personalNotes: readonly string[];
};

export type LocalDateTime = string;

export type IdentifiedWrittenMeals = {
  meals: readonly { eatenAt: LocalDateTime; dishes: IdentifiedDishes["dishes"] }[];
};

export type EstimationProviderReply<TOutput> = {
  output: TOutput;
  usage: TokenUsage;
};

export type IdentifiedDishes = { dishes: readonly IdentifiedDish[] };

export type IdentifiedDish = {
  name: string;
  quantity: number;
  unit: string;
  ingredients: readonly IdentifiedIngredient[];
  shopItem?: IdentifiedShopItem | undefined;
  // この料理を含むセット・定食を shopItem に持つ、同じ食事の料理の item
  includedInShopItem?: string | undefined;
};

export type IdentifiedShopItem = {
  shop: string;
  item: string;
  size: string | undefined;
  servings: number;
};

export type IdentifiedIngredient = {
  name: string;
  quantity: number;
  unit: string;
  edibleGrams: number;
  foodCompositionQuery: string;
  nutritionLabel:
    | {
        basisGrams: number;
        basisGramsEstimated: boolean;
        nutrients: Readonly<Record<string, number>>;
      }
    | undefined;
};

export type ShopItemMatchRequest = {
  writtenText: string;
  item: string;
  size: string | undefined;
  menuItemNames: readonly string[];
};

// itemName の undefined は、どの品か1つに決まらないこと
export type MatchedShopItem = { itemName: string | undefined };

export type IngredientMatchRequest = {
  ingredients: readonly {
    name: string;
    foodCompositionQuery: string;
    candidates: readonly { foodNumber: string; name: string }[];
  }[];
};

export type MatchedIngredients = {
  ingredients: readonly IngredientMatch[];
};

export type IngredientMatch =
  | { source: "food_composition"; foodNumber: string }
  | { source: "estimated"; nutrients: Readonly<Record<MainNutrientName, number>> };

export type MainNutrientName = Extract<
  NutrientName,
  "energy_kcal" | "protein_g" | "fat_g" | "carbohydrate_g" | "fiber_g" | "salt_equivalent_g"
>;
