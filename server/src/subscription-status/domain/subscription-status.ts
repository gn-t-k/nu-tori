import type { FreeTrial } from "../../subscription/domain/compute-free-trial";
import type { Subscription } from "../../subscription/domain/compute-subscription";

export type SubscriptionStatus =
  | { type: "test_user" }
  | { type: "regular"; freeTrial: FreeTrial; subscription: Subscription };
