import { match } from "ts-pattern";
import { createWeightWrite } from "./create-weight-write";
import { decideStandardLoseGoal } from "./decide-standard-lose-goal";
import type { DeviceClient, DeviceSession } from "./device-client";
import { expiredAccountAgeDays } from "./expired-account-age-days";
import { requireFreeTrialEnded } from "./require-free-trial-ended";
import { addDays } from "../src/domain/add-days";
import { computeCalendarDayInTimeZone } from "../src/domain/compute-calendar-day-in-time-zone";
import { millisecondsPerDay } from "../src/domain/milliseconds-per-day";

export const scenarioNames = [
  "goal-deadline-passed",
  "unreviewed-week",
  "free-trial-expired",
] as const;

export type ScenarioName = (typeof scenarioNames)[number];

export const createScenario = (
  client: DeviceClient,
  scenario: ScenarioName,
): Promise<DeviceSession> =>
  match(scenario)
    .with("goal-deadline-passed", () => createGoalDeadlinePassed(client))
    .with("unreviewed-week", () => createUnreviewedWeek(client))
    .with("free-trial-expired", () => createFreeTrialExpired(client))
    .exhaustive();

const createGoalDeadlinePassed = async (client: DeviceClient): Promise<DeviceSession> => {
  const session = await client.signIn();
  const decidedAt = new Date(Date.now() - 49 * millisecondsPerDay);
  await decideGoalWithDailyWeights(session, client.timeZone, {
    decidedAt,
    deadlineOn: addDays(computeCalendarDayInTimeZone(decidedAt, client.timeZone), 30),
  });
  return session;
};

const createUnreviewedWeek = async (client: DeviceClient): Promise<DeviceSession> => {
  const decidedAt = new Date(Date.now() - 7 * millisecondsPerDay);
  const session = await client.signIn(new Date(decidedAt.getTime() - 2 * 60_000));
  await decideGoalWithDailyWeights(session, client.timeZone, {
    decidedAt,
    deadlineOn: addDays(computeCalendarDayInTimeZone(decidedAt, client.timeZone), 90),
  });
  return session;
};

const createFreeTrialExpired = async (client: DeviceClient): Promise<DeviceSession> => {
  const session = await client.signIn(
    new Date(Date.now() - expiredAccountAgeDays * millisecondsPerDay),
  );
  await requireFreeTrialEnded(session);
  return session;
};

const decideGoalWithDailyWeights = async (
  session: DeviceSession,
  timeZone: string,
  goal: { decidedAt: Date; deadlineOn: string },
): Promise<void> => {
  const firstMeasuredAt = goal.decidedAt.getTime() - 60_000;
  await session.pushAppliedWrites([createWeightWrite(firstMeasuredAt, timeZone)]);
  await decideStandardLoseGoal(session, goal);
  const laterMeasuredAts = Array.from(
    { length: Math.floor((Date.now() - firstMeasuredAt) / millisecondsPerDay) },
    (_, index) => firstMeasuredAt + (index + 1) * millisecondsPerDay,
  );
  if (laterMeasuredAts.length > 0) {
    await session.pushAppliedWrites(
      laterMeasuredAts.map((measuredAt) => createWeightWrite(measuredAt, timeZone)),
    );
  }
};
