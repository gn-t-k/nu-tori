import { ErrorFactory } from "@praha/error-factory";

export const deleteAccount = async (
  accountId: string,
  steps: {
    recordFreeTrialUsage: (accountId: string) => Promise<void>;
    revokeAppleAuthorization: (accountId: string) => Promise<void>;
    deleteRecords: (accountId: string) => Promise<void>;
    deleteMealPhotoFiles: (accountId: string) => Promise<void>;
    deleteAnalyticsEvents: (accountId: string) => Promise<void>;
    deleteAuthentication: (accountId: string) => Promise<void>;
    reportLateSweepFailure: (error: AccountDeletionLateSweepFailedError) => void;
  },
): Promise<void> => {
  await steps.recordFreeTrialUsage(accountId);
  await steps.revokeAppleAuthorization(accountId);
  await steps.deleteAnalyticsEvents(accountId);
  await steps.deleteMealPhotoFiles(accountId);
  await steps.deleteRecords(accountId);
  await steps.deleteAuthentication(accountId);
  await sweepLateArrivals("delete_records", steps.reportLateSweepFailure, () =>
    steps.deleteRecords(accountId),
  );
  await sweepLateArrivals("delete_meal_photo_files", steps.reportLateSweepFailure, () =>
    steps.deleteMealPhotoFiles(accountId),
  );
  // 分析の出来事は消す要求より前に届いた分だけが消えるので、記録とアラームを消し、送りかけの出来事を送り終えて送り手を止めてから消す
  await sweepLateArrivals("delete_analytics_events", steps.reportLateSweepFailure, () =>
    steps.deleteAnalyticsEvents(accountId),
  );
};

export class AccountDeletionLateSweepFailedError extends ErrorFactory({
  name: "AccountDeletionLateSweepFailedError",
  message: "アカウントの削除で、認証を消したあとの掃除に失敗した",
  fields: ErrorFactory.fields<{
    stage: "delete_records" | "delete_meal_photo_files" | "delete_analytics_events";
  }>(),
}) {}

const sweepLateArrivals = async (
  stage: AccountDeletionLateSweepFailedError["stage"],
  report: (error: AccountDeletionLateSweepFailedError) => void,
  step: () => Promise<void>,
): Promise<void> => {
  await step().catch((cause: unknown) => {
    report(new AccountDeletionLateSweepFailedError({ stage, cause }));
  });
};
