import { isRestedOn, type RestedDays } from "../../../goal/domain/goal-rest";
import type { DailyGuideAmounts } from "../daily-guide-amounts";

// 端末にも同じ手順を置く（docs/agents/shared-rules.md の「その日の1日の目安」）
export const findDailyGuideForDay = <
  TGoal extends {
    id: string;
    startedOn: string;
    decidedAt: Date;
    endedOn: string | undefined;
    rests: readonly (RestedDays & { dailyGuide: DailyGuideAmounts })[];
  },
  TDailyGuide extends DailyGuideAmounts & { goalId: string; effectiveOn: string },
>(
  calendarDay: string,
  goals: readonly TGoal[],
  dailyGuides: readonly TDailyGuide[],
):
  | {
      goal: TGoal;
      dailyGuide: TDailyGuide | undefined;
      rest: TGoal["rests"][number] | undefined;
      amounts: DailyGuideAmounts | undefined;
    }
  | undefined => {
  const goal = findLatest(
    goals.filter(
      ({ startedOn, endedOn }) =>
        startedOn <= calendarDay && (endedOn === undefined || endedOn > calendarDay),
    ),
    (a, b) =>
      a.startedOn === b.startedOn
        ? a.decidedAt.getTime() > b.decidedAt.getTime()
        : a.startedOn > b.startedOn,
  );
  if (goal === undefined) {
    return undefined;
  }
  const dailyGuide = findLatest(
    dailyGuides.filter(
      ({ goalId, effectiveOn }) => goalId === goal.id && effectiveOn <= calendarDay,
    ),
    (a, b) => a.effectiveOn > b.effectiveOn,
  );
  const rest: TGoal["rests"][number] | undefined = goal.rests.find((candidate) =>
    isRestedOn(candidate, calendarDay),
  );
  return { goal, dailyGuide, rest, amounts: rest?.dailyGuide ?? dailyGuide };
};

const findLatest = <TValue>(
  values: readonly TValue[],
  isLater: (a: TValue, b: TValue) => boolean,
): TValue | undefined =>
  values.reduce<TValue | undefined>(
    (latest, value) => (latest === undefined || isLater(value, latest) ? value : latest),
    undefined,
  );
