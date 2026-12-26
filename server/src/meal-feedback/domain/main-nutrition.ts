import type { FeedbackNutrient } from "./feedback-nutrient";

export type MainNutrition = Readonly<Record<"energyKcal" | FeedbackNutrient, number>>;
