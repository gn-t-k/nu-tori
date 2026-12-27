import {
  pullSyncChanges,
  type PullResult,
} from "../../../http/sync-routes/testing/pull-sync-changes";

export const pullDishContents = async (sessionToken: string, dishId: string) => {
  const { changes } = await (await pullSyncChanges(sessionToken)).json<PullResult>();
  return {
    dish: changes.find(({ kind, recordId }) => kind === "dish" && recordId === dishId)?.record,
    ingredients: changes
      .filter(({ kind, record }) => kind === "ingredient" && record["dishId"] === dishId)
      .map(({ record }) => record)
      .toSorted((a, b) => Number(a["positionInDish"]) - Number(b["positionInDish"])),
    status: changes.find(
      ({ kind, recordId }) => kind === "dish_estimation_status" && recordId === dishId,
    )?.record,
  };
};
