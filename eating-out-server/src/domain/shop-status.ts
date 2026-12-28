import type { UnconfirmedCheck } from "./summarize-unconfirmed-checks";

export type ShopStatus = {
  shop: string;
  domains: string[];
  url: string;
  checkedAt: string;
  isStale: boolean;
  needsReading: boolean;
  failureReason: UnconfirmedCheck["reason"] | null;
};
