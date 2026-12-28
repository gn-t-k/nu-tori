import { computeCalendarDayInTimeZone } from "../../domain/compute-calendar-day-in-time-zone";
import { isAppVersionAtLeast } from "../../domain/is-app-version-at-least";
import type { RecordId } from "../../domain/record-id";
import type { RecordKindStores } from "../../domain/record-kind-stores";
import type { RecordChangeTarget } from "../../domain/sync-ledger/record-change-target";
import { computeNutrientTotal } from "../../ingredient/domain/compute-nutrient-total";
import type { Meal } from "../../meal/domain/meal";
import { readMealContents } from "../../meal/domain/read-meal-contents";
import type { NewAmountQuestion } from "./amount-question-store";
import { identifyStapleServing } from "./identify-staple-serving";
import { mentionsAmount } from "./mentions-amount";
import { remembersAmount } from "./remembers-amount";

type AskAmountStores = Pick<
  RecordKindStores,
  | "amountQuestion"
  | "dish"
  | "dishEstimationStatus"
  | "ingredient"
  | "latestAppVersion"
  | "meal"
  | "mealEstimationStatus"
  | "personalNote"
  | "sentText"
>;

export const askAmount = (
  stores: AskAmountStores,
  addChange: (change: RecordChangeTarget<"amount_question">) => void,
  mealId: RecordId,
  askedAt: Date,
): boolean => {
  const question = chooseQuestion(stores, mealId, askedAt);
  if (question === undefined) {
    return false;
  }
  stores.amountQuestion.insert(question);
  addChange({ recordType: "amount_question", recordId: mealId });
  return true;
};

const minimumEnergyKcal = 200;
const maximumIgnoredInARow = 3;

const chooseQuestion = (
  stores: AskAmountStores,
  mealId: RecordId,
  askedAt: Date,
): NewAmountQuestion | undefined => {
  const contents = readMealContents(stores, mealId);
  if (
    contents === undefined ||
    stores.amountQuestion.find(mealId) !== undefined ||
    !isAppVersionAtLeast(stores.latestAppVersion.find() ?? "", [1, 4, 0]) ||
    hasLaterMeal(stores, contents.meal) ||
    hasWrittenAmount(stores, contents.meal) ||
    hasAskedEnough(stores, contents.meal, askedAt)
  ) {
    return undefined;
  }
  const [largest] = contents.dishes
    .flatMap(({ dish, ingredients }) =>
      ingredients.flatMap((ingredient) => {
        const serving = identifyStapleServing(
          { name: dish.name, ingredientCount: ingredients.length },
          ingredient,
        );
        const energy = computeNutrientTotal([ingredient], "energy_kcal");
        return serving === undefined || energy.type !== "exactly"
          ? []
          : [{ ingredient, serving, energyKcal: energy.value }];
      }),
    )
    .toSorted((a, b) => b.energyKcal - a.energyKcal);
  if (
    largest === undefined ||
    largest.energyKcal < minimumEnergyKcal ||
    stores.personalNote.findAll().some(({ body }) => remembersAmount(body, largest.serving.portion))
  ) {
    return undefined;
  }
  return {
    mealId,
    ingredientId: largest.ingredient.id,
    serving: largest.serving,
    estimatedGrams: largest.ingredient.quantity * largest.ingredient.edibleGramsPerUnit,
    askedAt,
  };
};

const hasLaterMeal = ({ meal: store }: Pick<RecordKindStores, "meal">, meal: Meal): boolean =>
  store
    .findIdsSentOrEatenSince(meal.sentAt)
    .some((id) => (store.find(id)?.sentAt.getTime() ?? 0) > meal.sentAt.getTime());

const hasWrittenAmount = (
  { sentText }: Pick<RecordKindStores, "sentText">,
  { sentTextId }: Meal,
): boolean => sentTextId !== undefined && mentionsAmount(sentText.find(sentTextId)?.body ?? "");

const hasAskedEnough = (
  { amountQuestion }: Pick<RecordKindStores, "amountQuestion">,
  { sentTimeZone }: Meal,
  now: Date,
): boolean => {
  const latest = amountQuestion.findLatest(maximumIgnoredInARow);
  const latestAskedAt = amountQuestion.findLatestAskedAt();
  const toDay = (instant: Date) => computeCalendarDayInTimeZone(instant, sentTimeZone);
  return (
    (latestAskedAt !== undefined && toDay(latestAskedAt) === toDay(now)) ||
    (latest.length === maximumIgnoredInARow &&
      latest.every(({ answeredGrams }) => answeredGrams === undefined))
  );
};
