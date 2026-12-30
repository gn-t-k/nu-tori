import { findLatestValidTimeZone } from "../../domain/find-latest-valid-time-zone";
import type { LatestTimeZoneStore } from "../../domain/latest-time-zone-store";

// プラグインの要求は使う人のタイムゾーンを持たない。アプリを使ったことが無ければ日本にいるとみなす
export const findPluginTimeZone = (store: LatestTimeZoneStore): string =>
  findLatestValidTimeZone(store) ?? "Asia/Tokyo";
