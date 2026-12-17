import {
  pullSyncChanges,
  type PullResult,
} from "../../../http/sync-routes/testing/pull-sync-changes";

export const pullWeightRecordChanges = async (
  sessionToken: string,
  query: Parameters<typeof pullSyncChanges>[1] = {},
): Promise<PullResult> => {
  const pulled = await (await pullSyncChanges(sessionToken, query)).json<PullResult>();
  return {
    ...pulled,
    changes: pulled.changes.filter(({ kind }) => kind.startsWith("weight_record")),
  };
};
