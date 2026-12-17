import {
  pullSyncChanges,
  type PullResult,
} from "../../../http/sync-routes/testing/pull-sync-changes";
import { requireLastSequence } from "../../../http/sync-routes/testing/require-last-sequence";
import { recordPhotographedMeal } from "./record-photographed-meal";
import { runEstimationAlarm } from "./run-estimation-alarm";

export const recordEstimatedMeal = async (accountId: string, sessionToken: string) => {
  const mealId = await recordPhotographedMeal(sessionToken);
  await runEstimationAlarm(accountId);
  const { changes } = await (await pullSyncChanges(sessionToken)).json<PullResult>();
  const recordIdNamed = (kind: string, name: string): string => {
    const found = changes.find((change) => change.kind === kind && change.record["name"] === name);
    if (found === undefined) {
      throw new Error(`推定で ${kind} の ${name} ができていない`);
    }
    return found.recordId;
  };
  return {
    mealId,
    dishId: (name: string) => recordIdNamed("dish", name),
    ingredientId: (name: string) => recordIdNamed("ingredient", name),
    lastSequence: requireLastSequence(changes),
  };
};
