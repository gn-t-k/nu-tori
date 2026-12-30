import { and, gt, isNull, or, type SQL } from "drizzle-orm";
import { computeRunningSince } from "../domain/compute-running-since";
import { researchLimits } from "../domain/research-limits";
import { catalogTables } from "./catalog-tables";
import { isSearchWaiting } from "./is-search-waiting";

const { searchFindings, searchMisses, searchPickups } = catalogTables;

// searches に searchPickups・searchFindings・searchMisses を left join した問い合わせの条件。時間切れの調べものは、別の調べものが始まりうるので、終わったものとみる
export const isSearchUnfinished = (now: Date): SQL | undefined =>
  and(
    or(
      gt(searchPickups.pickedUpAt, computeRunningSince(now, researchLimits.runningMinutes)),
      isSearchWaiting(now),
    ),
    isNull(searchFindings.searchId),
    isNull(searchMisses.searchId),
  );
