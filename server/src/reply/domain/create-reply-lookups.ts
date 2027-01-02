import { computeCalendarDayInTimeZone } from "../../domain/compute-calendar-day-in-time-zone";
import { findFoods } from "../../domain/food-composition/find-foods";
import type { RecordKindStores } from "../../domain/record-kind-stores";
import { searchMeals } from "../../meal/domain/search-meals";
import { summarizeIntake } from "../../meal/domain/summarize-intake";
import { summarizeNutrients } from "../../meal/domain/summarize-nutrients";
import type { SentText } from "../../sent-text/domain/sent-text";
import { readDailyWeights } from "../../weight-trend/domain/read-daily-weights";
import { summarizeWeightHistory } from "../../weight-trend/domain/summarize-weight-history";
import type { MealPhotoArchive } from "../../meal/domain/meal-photo-archive";
import { compareWithRemaining } from "./compare-with-remaining";
import { findShopItems } from "./find-shop-items";
import type { ListShopMenu } from "./list-shop-menu";
import type { ReplyContextDaySituation } from "./reply-context";
import { readReplyGuide } from "./read-reply-guide";
import type { ReplyLookups } from "./reply-lookups";
import { viewPhotos } from "./view-photos";

export const createReplyLookups = (
  stores: Parameters<typeof searchMeals>[0] &
    Parameters<typeof summarizeIntake>[0] &
    Pick<RecordKindStores, "mealPhoto" | "weightRecord">,
  { sentAt, timeZone }: Pick<SentText, "sentAt" | "timeZone">,
  daySituation: ReplyContextDaySituation,
  { listShopMenu, archive }: { listShopMenu: ListShopMenu | undefined; archive: MealPhotoArchive },
): ReplyLookups => ({
  searchMeals: (query) => searchMeals(stores, query, sentAt),
  summarizeIntake: (query) =>
    summarizeIntake(stores, query, computeCalendarDayInTimeZone(sentAt, timeZone)),
  summarizeNutrients: (query) =>
    summarizeNutrients(stores, query, computeCalendarDayInTimeZone(sentAt, timeZone)),
  readWeightHistory: (query) =>
    summarizeWeightHistory(readDailyWeights(stores.weightRecord), query),
  findFoods: ({ foods }) => findFoods(foods),
  compareWithRemaining: (foods) => compareWithRemaining(foods, daySituation),
  readGuide: readReplyGuide,
  viewPhotos: (query) => viewPhotos(stores, archive, query),
  findShopItems:
    listShopMenu === undefined
      ? undefined
      : (query) => findShopItems(listShopMenu, daySituation, query),
});
