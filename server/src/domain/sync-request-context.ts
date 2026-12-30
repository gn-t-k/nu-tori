import { isTimeZoneName } from "./is-time-zone-name";

export type SyncRequestContext = {
  receivedAt: Date;
  timeZone: string | undefined;
};

export const toSyncRequestContext = (request: {
  timeZone: string;
  receivedAt: Date;
}): SyncRequestContext => ({
  receivedAt: request.receivedAt,
  timeZone: isTimeZoneName(request.timeZone) ? request.timeZone : undefined,
});
