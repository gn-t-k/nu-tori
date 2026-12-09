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
    reportRetryFailure: (error: AccountDeletionRetryFailedError) => void;
  },
): Promise<void> => {
  await steps.recordFreeTrialUsage(accountId);
  await steps.revokeAppleAuthorization(accountId);
  await steps.deleteRecords(accountId);
  await steps.deleteMealPhotoFiles(accountId);
  // 分析の出来事は消す要求より前に届いた分だけが消えるので、記録とアラームを消し、送りかけの出来事を送り終えて送り手を止めてから消す
  await steps.deleteAnalyticsEvents(accountId);
  await steps.deleteAuthentication(accountId);
  await retryOnce("delete_records", steps.reportRetryFailure, () => steps.deleteRecords(accountId));
  await retryOnce("delete_meal_photo_files", steps.reportRetryFailure, () =>
    steps.deleteMealPhotoFiles(accountId),
  );
};

export class AccountDeletionRetryFailedError extends ErrorFactory({
  name: "AccountDeletionRetryFailedError",
  message: "アカウントの削除の2回目の段に失敗した",
  fields: ErrorFactory.fields<{ stage: "delete_records" | "delete_meal_photo_files" }>(),
}) {}

const retryOnce = async (
  stage: AccountDeletionRetryFailedError["stage"],
  report: (error: AccountDeletionRetryFailedError) => void,
  step: () => Promise<void>,
): Promise<void> => {
  await step().catch((cause: unknown) => {
    report(new AccountDeletionRetryFailedError({ stage, cause }));
  });
};
