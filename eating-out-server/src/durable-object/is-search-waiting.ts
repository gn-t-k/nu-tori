import { and, gt, isNull, type SQL } from "drizzle-orm";
import { computeRunningSince } from "../domain/compute-running-since";
import { researchLimits } from "../domain/research-limits";
import { catalogTables } from "./catalog-tables";

const { searches, searchPickups } = catalogTables;

// searches に searchPickups を left join した問い合わせの条件
export const isSearchWaiting = (now: Date): SQL | undefined =>
  and(
    isNull(searchPickups.searchId),
    gt(searches.startedAt, computeRunningSince(now, researchLimits.waitingMinutes)),
  );
