import type { RecordId } from "../../domain/record-id";
import type { DailyGuide } from "./daily-guide";

export type DailyGuideStore = {
  find: (id: RecordId) => DailyGuide | undefined;
  findAll: () => DailyGuide[];
  findByGoalAndEffectiveDay: (goalId: RecordId, effectiveOn: string) => DailyGuide | undefined;
  findLatestOfGoalBefore: (goalId: RecordId, calendarDay: string) => DailyGuide | undefined;
  insert: (dailyGuide: DailyGuide) => void;
};
