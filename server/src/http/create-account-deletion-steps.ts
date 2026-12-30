import { captureException } from "@sentry/cloudflare";
import { createAppleRefreshTokenStore } from "../auth/create-apple-refresh-token-store";
import type { createAuthentication } from "../auth/create-authentication";
import { deletePluginAuthorizations } from "../auth/plugin/delete-plugin-authorizations";
import { revokeAppleRefreshToken } from "../auth/revoke-apple-refresh-token";
import type { AccountDeletionLateSweepFailedError } from "../domain/delete-account";
import { getAccountDurableObject } from "../durable-object/get-account-durable-object";
import { deleteMealPhotoFilesOfAccount } from "../meal/durable-object/delete-meal-photo-files-of-account";
import { deletePostHogPerson } from "../observability/delete-posthog-person";
import { createFreeTrialUsageStore } from "../subscription/d1/create-free-trial-usage-store";

export const createAccountDeletionSteps = (
  env: Env,
  authentication: ReturnType<typeof createAuthentication>,
) => {
  const appleRefreshTokens = createAppleRefreshTokenStore(env.DB, env.APPLE_REFRESH_TOKEN_KEYS);
  return {
    recordFreeTrialUsage: (accountId: string) =>
      createFreeTrialUsageStore(env.DB, env.APPLE_SUB_HASH_KEYS).record(accountId),
    revokeAppleAuthorization: async (accountId: string) => {
      const refreshToken = await appleRefreshTokens.find(accountId);
      if (refreshToken !== undefined) {
        await revokeAppleRefreshToken(env, refreshToken);
      }
      await appleRefreshTokens.delete(accountId);
    },
    deleteRecords: async (accountId: string) => {
      await getAccountDurableObject(env, accountId).deleteRecords();
    },
    deleteMealPhotoFiles: async (accountId: string) => {
      await deleteMealPhotoFilesOfAccount(env.PHOTOS, accountId);
    },
    reportLateSweepFailure: (error: AccountDeletionLateSweepFailedError) => {
      captureException(error);
    },
    deleteAnalyticsEvents: async (accountId: string) => {
      if (env.POSTHOG_PROJECT_ID === undefined || env.POSTHOG_PERSONAL_API_KEY === undefined) {
        return;
      }
      await deletePostHogPerson(
        { projectId: env.POSTHOG_PROJECT_ID, personalApiKey: env.POSTHOG_PERSONAL_API_KEY },
        accountId,
      );
    },
    deleteAuthentication: async (accountId: string) => {
      await deletePluginAuthorizations(env.DB, accountId);
      const { internalAdapter } = await authentication.$context;
      await internalAdapter.deleteUser(accountId);
    },
  };
};
