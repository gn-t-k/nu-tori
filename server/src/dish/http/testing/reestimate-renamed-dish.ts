import { vi } from "vitest";
import { runEstimationAlarm } from "../../../estimation/http/testing/run-estimation-alarm";
import {
  pullSyncChanges,
  type PullResult,
} from "../../../http/sync-routes/testing/pull-sync-changes";

export const reestimateRenamedDish = async (
  accountId: string,
  sessionToken: string,
  dishId: string,
): Promise<string[]> => {
  vi.setSystemTime(Date.now() + 1000);
  if (!(await runEstimationAlarm(accountId))) {
    throw new Error("推定し直しの予定のアラームが張られていない");
  }
  const { changes } = await (await pullSyncChanges(sessionToken)).json<PullResult>();
  const replacingIngredientIds = changes
    .filter(({ kind, record }) => kind === "ingredient" && record["dishId"] === dishId)
    .map(({ recordId }) => recordId);
  if (replacingIngredientIds.length === 0) {
    throw new Error("推定し直しが当たらなかった");
  }
  return replacingIngredientIds;
};
