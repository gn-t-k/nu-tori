import { match } from "ts-pattern";
import type { Subscription } from "../compute-subscription";

export const computeSubscriptionEnd = (subscription: Subscription): Date | undefined =>
  match(subscription)
    .with({ type: "none" }, () => undefined)
    .with({ type: "subscribed" }, ({ periodEndsAt, billingGrace }) =>
      match(billingGrace)
        .with({ type: "none" }, () => periodEndsAt)
        .with({ type: "granted" }, ({ endsAt }) => endsAt)
        .exhaustive(),
    )
    .exhaustive();
