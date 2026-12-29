import { env } from "cloudflare:workers";
import { app } from "../../app";
import type { PullResult } from "./pull-sync-changes";

export const pullSyncHistory = (
  sessionToken: string,
  query: { kinds: string[]; beforeSequence?: number },
) => {
  const params = new URLSearchParams([
    ...query.kinds.map((kind) => ["kinds", kind]),
    ...(query.beforeSequence === undefined
      ? []
      : [["beforeSequence", String(query.beforeSequence)]]),
    ["timeZone", "Asia/Tokyo"],
  ]);
  return app.request(
    `/v1/sync/history?${params.toString()}`,
    { headers: { authorization: `Bearer ${sessionToken}` } },
    env,
  );
};

export type PullHistoryResult = {
  changes: PullResult["changes"];
  nextBeforeSequence: number | null;
  newestSequence: number;
  completeFrom: string | null;
  startedOn: string | null;
};
