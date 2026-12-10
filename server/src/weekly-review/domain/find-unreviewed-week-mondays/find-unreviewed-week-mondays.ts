import { addDays } from "../../../domain/add-days";
import { computeStartOfWeek } from "../../../domain/compute-start-of-week";
import { daysPerWeek } from "../../../domain/days-per-week";

export const findUnreviewedWeekMondays = ({
  today,
  firstGoalStartedOn,
  latestReviewEffectiveOn,
  latestEstimateEffectiveOn,
}: {
  today: string;
  firstGoalStartedOn: string | undefined;
  latestReviewEffectiveOn: string | undefined;
  latestEstimateEffectiveOn: string | undefined;
}): string[] => {
  if (firstGoalStartedOn === undefined) {
    return [];
  }
  const thisMonday = computeStartOfWeek(today);
  const mondays: string[] = [];
  for (
    let monday = addDays(
      computeStartOfWeek(latestReviewEffectiveOn ?? firstGoalStartedOn),
      daysPerWeek,
    );
    monday <= thisMonday;
    monday = addDays(monday, daysPerWeek)
  ) {
    if (latestEstimateEffectiveOn === undefined || latestEstimateEffectiveOn < monday) {
      mondays.push(monday);
    }
  }
  return mondays;
};
