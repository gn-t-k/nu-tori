import { R } from "@praha/byethrow";
import { GoalSetupRequestRejectedError } from "../goal-setup-request-rejected-error";
import { acceptedDeadlineDays } from "./accepted-deadline-days";
import { countDaysInclusive } from "./count-days-inclusive";

export const countAcceptedDaysToDeadline = ({
  startedOn,
  deadlineOn,
}: {
  startedOn: string;
  deadlineOn: string;
}): R.Result<number, GoalSetupRequestRejectedError> => {
  const days = countDaysInclusive(startedOn, deadlineOn);
  return acceptedDeadlineDays.minimum <= days && days <= acceptedDeadlineDays.maximum
    ? R.succeed(days)
    : R.fail(new GoalSetupRequestRejectedError({ reason: "deadline_out_of_range" }));
};
