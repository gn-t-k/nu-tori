import { R } from "@praha/byethrow";
import { ErrorFactory } from "@praha/error-factory";
import { match } from "ts-pattern";
import type { RecordId } from "../../../domain/record-id";
import { loadFoodComposition } from "../../../domain/food-composition/load-food-composition";
import { isNutrientName } from "../../../domain/food-composition/nutrient-name";
import type { MealPhotoArchive } from "../../../meal/domain/meal-photo-archive";
import { readReceivedMealPhotos } from "../../../meal/domain/read-received-meal-photos";
import type { BegunEstimationAttempt, WrittenMealTarget } from "../begin-estimation-attempts";
import { composeIngredientAmount } from "../compose-ingredient-amount";
import { composeLabeledIngredient } from "../compose-labeled-ingredient";
import type { EstimatedDish } from "../estimated-dish";
import type { EstimationAttemptOutcome } from "../estimation-attempt-outcome";
import { estimationAttemptTimeLimitMs } from "../estimation-attempt-time-limit-ms";
import type { EstimationAttemptUsage } from "../estimation-attempt-usage";
import type {
  EstimationProvider,
  EstimationProviderReply,
  IdentifiedDishes,
  IdentifiedIngredient,
  IngredientMatch,
  IngredientMatchRequest,
  MatchedIngredients,
} from "../estimation-provider";
import { toLlmAttemptFailure } from "../../../domain/to-llm-attempt-failure";
import type { TokenUsage } from "../../../domain/token-usage";
import { computeWrittenMealEatenAt } from "../compute-written-meal-eaten-at";
import { findFailedCallUsage } from "../find-failed-call-usage";
import { findShopDishes } from "../find-shop-dishes";
import { isNonNegative } from "../is-non-negative";
import { isPossibleInFood } from "../is-possible-in-food";
import { isValidIdentifiedDishes } from "../is-valid-identified-dishes";
import type { SearchShopItem } from "../search-shop-item";
import { toWrittenMealsRequest } from "../to-written-meals-request";

export const runEstimationAttempt = async (
  deps: {
    archive: MealPhotoArchive;
    provider: EstimationProvider;
    searchShopItem: SearchShopItem;
  },
  request: Pick<BegunEstimationAttempt, "photoIds" | "target" | "personalNotes">,
): Promise<EstimationAttemptOutcome> => {
  const { target, personalNotes } = request;
  const photos =
    target.type === "written_meal" ? [] : await readPhotos(deps.archive, request.photoIds);
  const signal = AbortSignal.timeout(estimationAttemptTimeLimitMs);
  const attempted = await R.pipe(
    target.type === "written_meal"
      ? identifyWrittenMeals(deps.provider, { sentText: target.sentText, personalNotes }, signal)
      : identifyDishes(deps.provider, { photos, target, personalNotes }, signal),
    R.andThen(async ({ identified, writtenMealShapes }) => {
      const { found, matchShopItemsUsage } = await findShopDishes(
        {
          searchShopItem: deps.searchShopItem,
          matchShopItem: (item) => deps.provider.matchShopItem(item, signal),
        },
        identified.output.dishes,
        toWrittenAboutDishes(target),
      );
      const remaining = leaveOutShopSetParts(found);
      const dishesToMatch = remaining.flatMap(({ dish, shopDish }) =>
        shopDish === undefined ? dish : [],
      );
      return R.pipe(
        matchIngredients(
          deps.provider,
          { dishes: dishesToMatch },
          { identifyDishes: identified.usage, matchShopItems: matchShopItemsUsage },
          signal,
        ),
        R.map(({ dishes: matchedDishes, usage }) => {
          const dishes = fillWithMatchedDishes(remaining, matchedDishes);
          return {
            usage,
            ...(writtenMealShapes === undefined
              ? { dishes, writtenMeals: undefined }
              : toWrittenMeals(dishes, writtenMealShapes)),
          };
        }),
      );
    }),
  );
  return R.isSuccess(attempted)
    ? { result: "succeeded", ...attempted.value }
    : attempted.error.outcome;
};

const toWrittenAboutDishes = (
  target: BegunEstimationAttempt["target"],
): Parameters<typeof findShopDishes>[2] =>
  match(target)
    .returnType<Parameters<typeof findShopDishes>[2]>()
    .with({ type: "written_meal" }, ({ sentText }) => ({
      text: sentText.body,
      correctedServings: undefined,
    }))
    .with({ type: "dish" }, ({ dish: { name, correctedQuantity, correctedIngredients } }) =>
      [correctedQuantity, ...correctedIngredients].every(
        (corrected) => corrected === undefined || corrected.unit === "食",
      )
        ? { text: name, correctedServings: correctedQuantity?.value }
        : undefined,
    )
    .with({ type: "meal" }, ({ caption }) =>
      caption === undefined ? undefined : { text: caption.body, correctedServings: undefined },
    )
    .with({ type: "ingredient" }, () => undefined)
    .exhaustive();

type FoundShopDish = Awaited<ReturnType<typeof findShopDishes>>["found"][number];

// セット・定食の公表値には、含まれる汁物や小鉢の分も入っている。公表値が引けなければ、分かれたまま推定する
const leaveOutShopSetParts = (found: readonly FoundShopDish[]): readonly FoundShopDish[] => {
  const publishedItems = found.flatMap(({ dish, shopDish }) =>
    shopDish === undefined ? [] : (dish.shopItem?.item ?? []),
  );
  return found.filter(
    ({ dish: { includedInShopItem } }) =>
      includedInShopItem === undefined || !publishedItems.includes(includedInShopItem),
  );
};

const fillWithMatchedDishes = (
  found: readonly FoundShopDish[],
  matchedDishes: readonly EstimatedDish[],
): EstimatedDish[] => {
  const unfilled = [...matchedDishes];
  return found.flatMap(({ shopDish }) => shopDish ?? unfilled.shift() ?? []);
};

type Identified = {
  identified: EstimationProviderReply<IdentifiedDishes>;
  writtenMealShapes: WrittenMealShape[] | undefined;
};

type WrittenMealShape = { eatenAt: Date; dishCount: number };

const identifyDishes = (
  provider: EstimationProvider,
  request: Parameters<EstimationProvider["identifyDishes"]>[0],
  signal: AbortSignal,
): R.ResultAsync<Identified, EstimationAttemptFailedError> =>
  R.pipe(
    provider.identifyDishes(request, signal),
    R.mapError((error) =>
      toAttemptFailed(error, "identify_dishes", {
        identifyDishes: findFailedCallUsage(error),
        matchShopItems: undefined,
        matchIngredients: undefined,
      }),
    ),
    R.andThen((identified) =>
      isValidIdentifiedDishes(identified.output, request.target)
        ? R.succeed({ identified, writtenMealShapes: undefined })
        : R.fail(invalidIdentification(identified.usage)),
    ),
  );

const identifyWrittenMeals = (
  provider: EstimationProvider,
  {
    sentText,
    personalNotes,
  }: Pick<WrittenMealTarget, "sentText"> & Pick<BegunEstimationAttempt, "personalNotes">,
  signal: AbortSignal,
): R.ResultAsync<Identified, EstimationAttemptFailedError> =>
  R.pipe(
    provider.identifyWrittenMeals(toWrittenMealsRequest(sentText, personalNotes), signal),
    R.mapError((error) =>
      toAttemptFailed(error, "identify_dishes", {
        identifyDishes: findFailedCallUsage(error),
        matchShopItems: undefined,
        matchIngredients: undefined,
      }),
    ),
    R.andThen(({ output, usage }) => {
      const writtenMealShapes = output.meals.map(({ eatenAt, dishes }) => ({
        eatenAt: computeWrittenMealEatenAt(eatenAt, sentText),
        dishCount: dishes.length,
      }));
      const dishes = output.meals.flatMap(({ dishes: mealDishes }) => mealDishes);
      if (
        !writtenMealShapes.every(
          (shape): shape is WrittenMealShape => shape.eatenAt !== undefined,
        ) ||
        !isValidIdentifiedDishes({ dishes }, { type: "meal" })
      ) {
        return R.fail(invalidIdentification(usage));
      }
      return R.succeed({ identified: { output: { dishes }, usage }, writtenMealShapes });
    }),
  );

const invalidIdentification = (usage: TokenUsage): EstimationAttemptFailedError =>
  new EstimationAttemptFailedError({
    outcome: {
      result: "invalid_response",
      failedStage: "identify_dishes",
      usage: { identifyDishes: usage, matchShopItems: undefined, matchIngredients: undefined },
    },
  });

const toWrittenMeals = (
  dishes: readonly EstimatedDish[],
  shapes: readonly WrittenMealShape[],
): Pick<Extract<EstimationAttemptOutcome, { result: "succeeded" }>, "dishes" | "writtenMeals"> => {
  const meals: { eatenAt: Date; dishes: EstimatedDish[] }[] = [];
  let start = 0;
  for (const { eatenAt, dishCount } of shapes) {
    const mealDishes = dishes.slice(start, start + dishCount);
    start += dishCount;
    const sameTime = meals.find((meal) => meal.eatenAt.getTime() === eatenAt.getTime());
    if (sameTime !== undefined) {
      sameTime.dishes.push(...mealDishes);
    } else if (mealDishes.length > 0) {
      meals.push({ eatenAt, dishes: mealDishes });
    }
  }
  const [first, ...laterMeals] = meals;
  return first === undefined
    ? { dishes: [], writtenMeals: undefined }
    : { dishes: first.dishes, writtenMeals: { eatenAt: first.eatenAt, laterMeals } };
};

export class EstimationAttemptStoppedError extends ErrorFactory({
  name: "EstimationAttemptStoppedError",
  message: "推定の試みが途中で止まった",
  fields: ErrorFactory.fields<{ stage: "read_photos" | "find_candidates" }>(),
}) {}

type FailedOutcome = Exclude<EstimationAttemptOutcome, { result: "succeeded" }>;

type ProviderFailure = R.InferFailure<EstimationProvider["identifyDishes"]>;

class EstimationAttemptFailedError extends ErrorFactory({
  name: "EstimationAttemptFailedError",
  message: "推定の試みが通らなかった",
  fields: ErrorFactory.fields<{ outcome: FailedOutcome }>(),
}) {}

const readPhotos = async (
  archive: MealPhotoArchive,
  photoIds: readonly RecordId[],
): Promise<ArrayBuffer[]> => {
  try {
    return await readReceivedMealPhotos(archive, photoIds);
  } catch (cause) {
    throw new EstimationAttemptStoppedError({ stage: "read_photos", cause });
  }
};

const matchIngredients = (
  provider: EstimationProvider,
  identified: IdentifiedDishes,
  earlierUsage: Omit<EstimationAttemptUsage, "matchIngredients">,
  signal: AbortSignal,
): R.ResultAsync<
  { dishes: EstimatedDish[]; usage: EstimationAttemptUsage },
  EstimationAttemptFailedError
> => {
  const unlabeled = identified.dishes
    .flatMap(({ ingredients }) => ingredients)
    .filter(({ nutritionLabel }) => nutritionLabel === undefined);
  if (unlabeled.length === 0) {
    return Promise.resolve(
      R.succeed({
        dishes: composeDishes(identified, []),
        usage: { ...earlierUsage, matchIngredients: undefined },
      }),
    );
  }
  const request = { ingredients: unlabeled.map(findCandidates) };
  return R.pipe(
    provider.matchIngredients(request, signal),
    R.mapError((error) =>
      toAttemptFailed(error, "match_ingredients", {
        ...earlierUsage,
        matchIngredients: findFailedCallUsage(error),
      }),
    ),
    R.andThen((matched) => {
      const usage = { ...earlierUsage, matchIngredients: matched.usage };
      return isValidMatchedIngredients(request, matched.output)
        ? R.succeed({ dishes: composeDishes(identified, matched.output.ingredients), usage })
        : R.fail(
            new EstimationAttemptFailedError({
              outcome: { result: "invalid_response", failedStage: "match_ingredients", usage },
            }),
          );
    }),
  );
};

const findCandidates = (
  ingredient: IdentifiedIngredient,
): IngredientMatchRequest["ingredients"][number] => {
  const candidatesPerIngredient = 8;
  try {
    return {
      name: ingredient.name,
      foodCompositionQuery: ingredient.foodCompositionQuery,
      candidates: loadFoodComposition()
        .findCandidates(ingredient.foodCompositionQuery, candidatesPerIngredient)
        .map(({ foodNumber, name }) => ({ foodNumber, name })),
    };
  } catch (cause) {
    throw new EstimationAttemptStoppedError({ stage: "find_candidates", cause });
  }
};

const composeDishes = (
  identified: IdentifiedDishes,
  matches: readonly IngredientMatch[],
): EstimatedDish[] => {
  const remainingMatches = [...matches];
  return identified.dishes.map(({ name, quantity, unit, ingredients }) => ({
    name,
    quantity,
    unit,
    ingredients: ingredients.map((ingredient) =>
      ingredient.nutritionLabel === undefined
        ? {
            ...composeIngredientAmount(ingredient),
            ...toMatchedNutrients(remainingMatches.shift()),
          }
        : composeLabeledIngredient(ingredient, ingredient.nutritionLabel),
    ),
  }));
};

const toMatchedNutrients = (
  matched: IngredientMatch | undefined,
): Pick<EstimatedDish["ingredients"][number], "nutrientSource" | "nutrients"> => {
  if (matched === undefined) {
    throw new Error("確かめに通った ② の答えが、表示の無い材料より少ない");
  }
  return match(matched)
    .with({ source: "food_composition" }, ({ foodNumber }) => {
      const entry = loadFoodComposition().findByFoodNumber(foodNumber);
      if (entry === undefined) {
        throw new Error(`候補にあった食品番号が成分表に無い: ${foodNumber}`);
      }
      return {
        nutrientSource: { type: "food_composition", foodNumber } as const,
        // 成分表の「-」は不明で、項目を持たない
        nutrients: entry.nutrients,
      };
    })
    .with({ source: "estimated" }, ({ nutrients }) => ({
      nutrientSource: { type: "estimated" } as const,
      nutrients,
    }))
    .exhaustive();
};

const toAttemptFailed = (
  error: ProviderFailure,
  failedStage: "identify_dishes" | "match_ingredients",
  usage: EstimationAttemptUsage,
): EstimationAttemptFailedError =>
  new EstimationAttemptFailedError({
    outcome: { ...toLlmAttemptFailure(error, error.cause), failedStage, usage },
  });

const isValidMatchedIngredients = (
  request: IngredientMatchRequest,
  { ingredients }: MatchedIngredients,
): boolean =>
  ingredients.length === request.ingredients.length &&
  ingredients.every((matched, index) =>
    match(matched)
      .with({ source: "food_composition" }, ({ foodNumber }) =>
        (request.ingredients[index]?.candidates ?? []).some(
          (candidate) => candidate.foodNumber === foodNumber,
        ),
      )
      .with({ source: "estimated" }, ({ nutrients }) => {
        const estimatedBasisGrams = 100;
        return Object.entries(nutrients).every(
          ([nutrient, amount]) =>
            isNutrientName(nutrient) &&
            isNonNegative(amount) &&
            isPossibleInFood(nutrient, amount, estimatedBasisGrams),
        );
      })
      .exhaustive(),
  );
