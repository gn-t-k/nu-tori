import type { AlarmJob } from "../alarm-job";
import { computeEarliestAlarmAt } from "../compute-earliest-alarm-at";

export const runAlarmJobs = async <Stores, Deps, Report>(
  jobs: readonly AlarmJob<Stores, Deps, Report>[],
  stores: Stores,
  deps: Deps,
): Promise<{
  nextAlarmAt: Date | undefined;
  error: unknown;
  reports: Report[];
}> => {
  const ran = [];
  for (const job of jobs) {
    ran.push({ job, outcome: await job.advance(stores, deps) });
  }
  return {
    nextAlarmAt: computeEarliestAlarmAt(
      ran.filter(({ outcome }) => outcome.result !== "left_to_alarm_retry").map(({ job }) => job),
      stores,
      new Date(),
    ),
    error: ran.map(({ outcome }) => outcome).find((outcome) => outcome.result !== "advanced")
      ?.error,
    reports: ran.map(({ outcome }) => outcome.report),
  };
};
