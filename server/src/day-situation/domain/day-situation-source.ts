import type { RecordId } from "../../domain/record-id";
import type { SituationDish } from "./day-situation";
import type { MainNutrition } from "./main-nutrition";

export type DaySituationSource = {
  calendarDay: string;
  localTime: string;
  meals: readonly DaySituationSourceMeal[];
  dailyGuide: MainNutrition | undefined;
  pastDailyGuides: ReadonlyMap<string, MainNutrition>;
  restResumesOn: string | undefined;
};

export type DaySituationSourceMeal = {
  id: RecordId;
  eatenAt: Date;
  sentAt: Date;
  calendarDay: string;
  localTime: string;
  dishes: readonly SituationDish[] | undefined;
};
