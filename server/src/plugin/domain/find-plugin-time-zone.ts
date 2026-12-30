import { findLatestValidTimeZone } from "../../domain/find-latest-valid-time-zone";
import type { LatestTimeZoneStore } from "../../domain/latest-time-zone-store";

// プラグインの要求は使う人のタイムゾーンを持たない
export const findPluginTimeZone = (store: LatestTimeZoneStore): string =>
  findLatestValidTimeZone(store) ?? "Asia/Tokyo";
