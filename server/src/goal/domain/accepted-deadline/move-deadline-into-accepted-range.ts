import { addDays } from "../../../domain/add-days";
import { acceptedDeadlineDays } from "./accepted-deadline-days";
import { countDaysInclusive } from "./count-days-inclusive";

export const moveDeadlineIntoAcceptedRange = ({
  startedOn,
  deadlineOn,
}: {
  startedOn: string;
  deadlineOn: string;
}): string => {
  const days = countDaysInclusive(startedOn, deadlineOn);
  if (days < acceptedDeadlineDays.minimum) {
    return addDays(startedOn, acceptedDeadlineDays.minimum - 1);
  }
  if (days > acceptedDeadlineDays.maximum) {
    return addDays(startedOn, acceptedDeadlineDays.maximum - 1);
  }
  return deadlineOn;
};
