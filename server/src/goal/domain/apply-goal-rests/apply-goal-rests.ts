import { addDays } from "../../../domain/add-days";
import { countDaysBetween } from "../../../domain/count-days-between";
import type { RestedDays } from "../goal-rest";

export const applyGoalRests = <TRest extends RestedDays>({
  decidedDeadlineOn,
  rests,
  endedOn,
}: {
  decidedDeadlineOn: string;
  rests: readonly TRest[];
  endedOn: string | undefined;
}): { deadlineOn: string; rests: TRest[] } => {
  const takenRests = rests.map((rest) =>
    endedOn === undefined || rest.resumesOn <= endedOn
      ? rest
      : { ...rest, resumesOn: endedOn < rest.startedOn ? rest.startedOn : endedOn },
  );
  return {
    deadlineOn: addDays(
      decidedDeadlineOn,
      takenRests.reduce(
        (days, { startedOn, resumesOn }) => days + countDaysBetween(startedOn, resumesOn),
        0,
      ),
    ),
    rests: takenRests,
  };
};
