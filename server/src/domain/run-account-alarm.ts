import { accountAlarmJobs } from "./account-alarm-jobs";
import type { RecordChangeWriter } from "./record-change-writer";
import type { RecordKindStores } from "./record-kind-stores";
import { runAlarmJobs } from "./run-alarm-jobs";

// 呼び出し側が error を投げ、Cloudflare のアラームのやり直しに任せる
export const runAccountAlarm = async (
  writeRecordChanges: RecordChangeWriter,
  stores: RecordKindStores,
  deps: Omit<Parameters<(typeof accountAlarmJobs)[number]["advance"]>[1], "writeRecordChanges">,
) => {
  const { nextAlarmAt, error, reports } = await runAlarmJobs(accountAlarmJobs, stores, {
    writeRecordChanges,
    ...deps,
  });
  return {
    nextAlarmAt,
    error,
    providerErrors: reports.flatMap(({ providerErrors }) => providerErrors),
    usageEvents: reports.flatMap(({ usageEvents }) => usageEvents),
    classifications: reports.flatMap(({ classifications }) => classifications),
    attempts: reports.flatMap(({ attempts }) => attempts),
    replyAttempts: reports.flatMap(({ replyAttempts }) => replyAttempts),
    mealFeedbacks: reports.flatMap(({ mealFeedbacks }) => mealFeedbacks),
  };
};
