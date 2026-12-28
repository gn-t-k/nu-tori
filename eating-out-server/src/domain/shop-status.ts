import type { UnconfirmedCheck } from "./summarize-unconfirmed-checks";

export type ShopStatus = {
  shop: string;
  domains: string[];
  url: string;
  checkedAt: string | null;
  isStale: boolean;
  isStopped: boolean;
  isRetracted: boolean;
  needsReading: boolean;
  failureReason: UnconfirmedCheck["reason"] | null;
};
