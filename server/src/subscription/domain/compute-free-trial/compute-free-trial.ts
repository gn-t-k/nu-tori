import { addDays } from "../../../domain/add-days";

export type FreeTrial =
  | { type: "available"; lastDay: string }
  | { type: "used_by_earlier_account" };

export const computeFreeTrial = (account: {
  startedOn: string;
  billingStartedOn: string;
  isExcludedByEarlierAccount: boolean;
}): FreeTrial => {
  if (account.isExcludedByEarlierAccount) {
    return { type: "used_by_earlier_account" };
  }
  const firstDay =
    account.startedOn > account.billingStartedOn ? account.startedOn : account.billingStartedOn;
  return { type: "available", lastDay: addDays(firstDay, freeTrialDays - 1) };
};

const freeTrialDays = 30;
