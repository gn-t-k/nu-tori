import { usualDishesRecordId } from "../usual-dishes/domain/usual-dishes-record-id";
import { usualMealTimesRecordId } from "../usual-meal-times/domain/usual-meal-times-record-id";
import { weightTrendRecordId } from "../weight-trend/domain/weight-trend-record-id";
import type { RecordId } from "./record-id";
import type { RecordType } from "./record-type";

export const computedRecordKinds = {
  usualDishes: {
    name: "usual_dishes",
    recordId: usualDishesRecordId,
    afterDeviceWritesTo: [
      "ai_utterance",
      "dish",
      "dish_estimation_status",
      "ingredient",
      "meal",
      "meal_estimation_status",
      "sent_text",
    ],
    afterChangesOf: [
      "dish",
      "dish_estimation_status",
      "ingredient",
      "meal",
      "meal_estimation_status",
      "sent_text",
    ],
  },
  usualMealTimes: {
    name: "usual_meal_times",
    recordId: usualMealTimesRecordId,
    afterDeviceWritesTo: ["meal", "missing_meal_question", "sent_text"],
    afterChangesOf: ["meal"],
  },
  weightTrend: {
    name: "weight_trend",
    recordId: weightTrendRecordId,
    afterDeviceWritesTo: ["weight_record"],
    afterChangesOf: [],
  },
} as const satisfies Record<string, ComputedRecordKind>;

type ComputedRecordKind = {
  name: RecordType;
  recordId: RecordId;
  afterDeviceWritesTo: readonly RecordType[];
  afterChangesOf: readonly RecordType[];
};
