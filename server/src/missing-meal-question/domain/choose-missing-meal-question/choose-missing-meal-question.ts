import { addDays } from "../../../domain/add-days";
import type { RecordedEnergyIntake } from "../../../expenditure-estimate/domain/recorded-energy-intake";
import type { MainMealSlot } from "../../../meal/domain/meal-slot";
import type { MissingMealQuestion } from "../missing-meal-question";

export const chooseMissingMealQuestion = ({
  reviewedMonday,
  startedUsingOn,
  recordedEnergyIntakes,
  askedQuestions,
}: {
  reviewedMonday: string;
  startedUsingOn: string | undefined;
  recordedEnergyIntakes: readonly RecordedEnergyIntake[];
  askedQuestions: readonly Pick<MissingMealQuestion, "slot" | "askedOn">[];
}): Pick<MissingMealQuestion, "slot" | "missingDayCount"> | undefined => {
  const twoWeeksAgo = addDays(reviewedMonday, -14);
  const fourWeeksAgo = addDays(reviewedMonday, -28);
  const recordedDays = recordedEnergyIntakes.filter(
    ({ calendarDay }) => fourWeeksAgo <= calendarDay && calendarDay < reviewedMonday,
  );
  if (
    (startedUsingOn !== undefined && twoWeeksAgo < startedUsingOn) ||
    askedQuestions.some(({ askedOn }) => fourWeeksAgo < askedOn) ||
    recordedDays.length < minimumRecordedDays
  ) {
    return undefined;
  }
  const recentDays = recordedDays.filter(({ calendarDay }) => twoWeeksAgo <= calendarDay);
  const [mostMissing] = slotsInAskingOrder
    .filter((slot) => !askedQuestions.some((asked) => asked.slot === slot))
    .map((slot) => ({
      slot,
      missingDayCount: countMissingDays(recentDays, slot),
      missingDayCountInFourWeeks: countMissingDays(recordedDays, slot),
    }))
    .filter(
      ({ missingDayCount, missingDayCountInFourWeeks }) =>
        missingDayCount > 0 &&
        missingDayCount * 2 >= recentDays.length &&
        missingDayCountInFourWeeks * 2 >= recordedDays.length,
    )
    .toSorted((a, b) => b.missingDayCountInFourWeeks - a.missingDayCountInFourWeeks);
  return mostMissing === undefined
    ? undefined
    : { slot: mostMissing.slot, missingDayCount: mostMissing.missingDayCount };
};

const minimumRecordedDays = 10;

const slotsInAskingOrder: readonly MainMealSlot[] = ["昼", "夜", "朝"];

const countMissingDays = (days: readonly RecordedEnergyIntake[], slot: MainMealSlot): number =>
  days.filter(({ kcalOfMainSlots }) => kcalOfMainSlots[slot] === undefined).length;
