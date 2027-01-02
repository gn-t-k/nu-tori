import { R } from "@praha/byethrow";
import { ErrorFactory } from "@praha/error-factory";
import { computeCalendarDayInTimeZone } from "../../domain/compute-calendar-day-in-time-zone";
import { countDaysBetween } from "../../domain/count-days-between";
import { isTimeZoneName } from "../../domain/is-time-zone-name";
import type { RecordChangeWriter } from "../../domain/record-change-writer";
import type { RecordId } from "../../domain/record-id";
import type { RecordKindStores } from "../../domain/record-kind-stores";
import type { UsageEvent } from "../../domain/usage-event";
import type { Goal } from "./goal";
import { GoalSetupRequestRejectedError } from "./goal-setup-request-rejected-error";

export const endGoalRest = (
  writeRecordChanges: RecordChangeWriter,
  stores: Pick<RecordKindStores, "goal">,
  { timeZone, restId }: { timeZone: string; restId: RecordId },
  now: Date,
): GoalRestEndResult =>
  writeRecordChanges(({ addChange }): GoalRestEndResult => {
    if (!isTimeZoneName(timeZone)) {
      return R.fail(new GoalSetupRequestRejectedError({ reason: "invalid_time_zone" }));
    }
    const goal = stores.goal.findByRest(restId);
    const rest = goal?.rests.find(({ id }) => id === restId);
    if (goal === undefined || rest === undefined) {
      return R.fail(new GoalRestNotFoundError());
    }
    const today = computeCalendarDayInTimeZone(now, timeZone);
    const endedOn = today < rest.startedOn ? rest.startedOn : today;
    if (
      goal.closure !== undefined ||
      rest.resumesOn <= endedOn ||
      stores.goal.hasRestEnding(restId)
    ) {
      return R.succeed({ answer: goal, usageEvents: [] });
    }
    stores.goal.insertRestEnding({ goalRestId: restId, endedOn, endedAt: now, timeZone });
    addChange({ recordType: "goal", recordId: goal.id });
    return R.succeed({
      answer: stores.goal.find(goal.id) ?? goal,
      usageEvents: [
        { name: "goal_rest_ended", restedDays: countDaysBetween(rest.startedOn, endedOn) },
      ],
    });
  });

type GoalRestEndResult = R.Result<
  { answer: Goal; usageEvents: UsageEvent[] },
  GoalSetupRequestRejectedError | GoalRestNotFoundError
>;

export class GoalRestNotFoundError extends ErrorFactory({
  name: "GoalRestNotFoundError",
  message: "終える休みが無い",
}) {}
