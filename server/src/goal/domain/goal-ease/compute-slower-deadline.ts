import { addDays } from "../../../domain/add-days";
import { acceptedDeadlineDays } from "../accepted-deadline";
import { countDaysInclusive } from "../accepted-deadline/count-days-inclusive";

export const computeSlowerDeadline = ({
  startedOn,
  deadlineOn,
}: {
  startedOn: string;
  deadlineOn: string;
}): string | undefined => {
  const days = Math.min(
    countDaysInclusive(startedOn, deadlineOn) * 2,
    acceptedDeadlineDays.maximum,
  );
  const slowerDeadlineOn = addDays(startedOn, days - 1);
  return slowerDeadlineOn > deadlineOn ? slowerDeadlineOn : undefined;
};
