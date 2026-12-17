import { match } from "ts-pattern";
import type { FreeTrial } from "../compute-free-trial";

export const isWithinFreeTrial = (freeTrial: FreeTrial, countedOn: string): boolean =>
  match(freeTrial)
    .with({ type: "available" }, ({ lastDay }) => countedOn <= lastDay)
    .with({ type: "used_by_earlier_account" }, () => false)
    .exhaustive();
