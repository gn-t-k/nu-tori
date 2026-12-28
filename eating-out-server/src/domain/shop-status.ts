import type { UnconfirmedCheck } from "./summarize-unconfirmed-checks";

export type ShopStatus = {
  shop: string;
  domains: string[];
  url: string;
  checkedAt: string;
  isStale: boolean;
  isStopped: boolean;
  needsReading: boolean;
  failureReason: UnconfirmedCheck["reason"] | null;
};
