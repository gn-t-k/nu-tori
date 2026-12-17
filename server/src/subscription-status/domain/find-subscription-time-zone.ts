import { findLatestValidTimeZone } from "../../domain/find-latest-valid-time-zone";
import type { RecordKindStores } from "../../domain/record-kind-stores";

export const findSubscriptionTimeZone = (
  stores: Pick<RecordKindStores, "latestTimeZone" | "firstSignIn">,
): string =>
  findLatestValidTimeZone(stores.latestTimeZone) ?? stores.firstSignIn.findTimeZone() ?? "UTC";
