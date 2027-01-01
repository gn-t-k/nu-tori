import type { RecordId } from "../../domain/record-id";
import type { Meal } from "../../meal/domain/meal";
import type { PhotoMealEntryMethod } from "../../meal/domain/meal-entry-method";

export type PhotoConversationStore = {
  insertUnclassified: (mealId: RecordId) => void;
  isUnclassified: (mealId: RecordId) => boolean;
  findUnclassifiedMealIds: () => RecordId[];
  removeUnclassified: (mealId: RecordId) => void;
  insertMeal: (meal: PhotoConversationMeal, classifiedAt: Date) => void;
  findMealsInEatenOrder: (sentTextId: RecordId) => PhotoConversationMeal[];
  hasPhoto: (photoId: RecordId) => boolean;
};

export type PhotoConversationMeal = Pick<
  Meal,
  "id" | "eatenAt" | "eatenAtUtcOffsetSeconds" | "photoIds"
> & {
  sentTextId: RecordId;
  entryMethod: PhotoMealEntryMethod;
};
