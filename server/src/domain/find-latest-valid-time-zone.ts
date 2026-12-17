import { isTimeZoneName } from "./is-time-zone-name";
import type { LatestTimeZoneStore } from "./latest-time-zone-store";

export const findLatestValidTimeZone = (store: LatestTimeZoneStore): string | undefined => {
  const timeZone = store.find();
  return timeZone !== undefined && isTimeZoneName(timeZone) ? timeZone : undefined;
};
