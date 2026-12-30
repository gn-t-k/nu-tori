import { getAccountDurableObject } from "../durable-object/get-account-durable-object";
import { createFreeTrialUsageStore } from "../subscription/d1/create-free-trial-usage-store";

// 2回目からは使い始めを動かさないので、サインインのたびに呼んでよい
export const recordFirstSignIn = async (
  env: Env,
  accountId: string,
  signIn: { timeZone: string | undefined; agreedTermsVersion: string | undefined },
): Promise<void> => {
  await getAccountDurableObject(env, accountId).recordFirstSignIn({
    signedInAt: new Date(),
    ...signIn,
    isFreeTrialUsedByEarlierAccount: await createFreeTrialUsageStore(
      env.DB,
      env.APPLE_SUB_HASH_KEYS,
    ).isUsed(accountId),
  });
};
