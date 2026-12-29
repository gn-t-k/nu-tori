import { computeCalendarDayInTimeZone } from "../../domain/compute-calendar-day-in-time-zone";
import type { RecordKindStores } from "../../domain/record-kind-stores";
import { searchMeals } from "../../meal/domain/search-meals";
import { summarizeIntake } from "../../meal/domain/summarize-intake";
import type { SentText } from "../../sent-text/domain/sent-text";
import { readDailyWeights } from "../../weight-trend/domain/read-daily-weights";
import { summarizeWeightHistory } from "../../weight-trend/domain/summarize-weight-history";
import type { ReplyLookups } from "./reply-lookups";

export const createReplyLookups = (
  stores: Parameters<typeof searchMeals>[0] &
    Parameters<typeof summarizeIntake>[0] &
    Pick<RecordKindStores, "weightRecord">,
  { sentAt, timeZone }: Pick<SentText, "sentAt" | "timeZone">,
): ReplyLookups => ({
  searchMeals: (query) => searchMeals(stores, query, sentAt),
  summarizeIntake: (query) =>
    summarizeIntake(stores, query, computeCalendarDayInTimeZone(sentAt, timeZone)),
  readWeightHistory: (query) =>
    summarizeWeightHistory(readDailyWeights(stores.weightRecord), query),
});
