import { isTimeZoneName } from "./is-time-zone-name";
import type { SyncClientState } from "./sync-client-state";

export type SyncRequestContext = {
  receivedAt: Date;
  timeZone: string | undefined;
};

export const toSyncRequestContext = (request: {
  clientState: SyncClientState;
  receivedAt: Date;
}): SyncRequestContext => ({
  receivedAt: request.receivedAt,
  timeZone: isTimeZoneName(request.clientState.timeZone) ? request.clientState.timeZone : undefined,
});
