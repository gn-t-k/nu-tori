import { R } from "@praha/byethrow";
import { match } from "ts-pattern";
import { computeDailyGuide } from "../../../daily-guide/domain/compute-daily-guide";
import type { DailyGuideAmounts } from "../../../daily-guide/domain/daily-guide-amounts";
import { addDays } from "../../../domain/add-days";
import type { RecordId } from "../../../domain/record-id";
import type { RecordKindStores } from "../../../domain/record-kind-stores";
import { offerWeightChange } from "../goal-offer";
import { type GoalRestLength, goalRestLengths } from "../goal-rest";
import { type GoalSetupBasis, resolveGoalSetupBasis } from "../goal-setup-basis";
import type { GoalSetupRequestRejectedError } from "../goal-setup-request-rejected-error";
import type { GoalSetupStores } from "../goal-setup-stores";
import type { WeightChangeDirection } from "../weight-change-direction";
import { computeSlowerDeadline } from "./compute-slower-deadline";
import { type EasableGoal, findEasableGoal } from "./find-easable-goal";

export type GoalEaseOptions = {
  startedOn: string;
  currentGoal: EasedGoal | undefined;
  rests: GoalRestOption[];
  slowerPace: SlowerPace | undefined;
};

export type GoalRestOption = {
  days: GoalRestLength;
  resumesOn: string;
  deadlineOn: string;
  dailyGuide: DailyGuideAmounts;
};

type EasedGoal = {
  direction: WeightChangeDirection;
  targetWeightKg: number;
  deadlineOn: string;
  dailyGuide: DailyGuideAmounts;
};

type SlowerPace = Pick<EasedGoal, "targetWeightKg" | "deadlineOn" | "dailyGuide">;

export const offerGoalEase = (
  stores: GoalSetupStores & Pick<RecordKindStores, "dailyGuide">,
  { timeZone }: { timeZone: string },
  now: Date,
): R.Result<GoalEaseOptions, GoalSetupRequestRejectedError> =>
  R.pipe(
    resolveGoalSetupBasis(stores, { timeZone, preUseEnergyIntakes: [], bodyData: undefined }, now),
    R.andThen((basis): R.Result<GoalEaseOptions, never> => {
      const { startedOn, expenditure } = basis;
      const easable = findEasableGoal(basis.currentGoal, startedOn);
      if (easable === undefined || expenditure === undefined) {
        return R.succeed({ startedOn, currentGoal: undefined, rests: [], slowerPace: undefined });
      }
      const { goal, direction, deadlineOn, canRest } = easable;
      const currentGoal = {
        direction,
        targetWeightKg: goal.targetWeightKg,
        deadlineOn,
        dailyGuide: getCurrentDailyGuide(stores, goal.id, startedOn),
      };
      return R.pipe(
        offerSlowerPace(basis, currentGoal),
        R.map((slowerPace) => ({
          startedOn,
          currentGoal,
          rests: canRest
            ? offerRests(easable, { startedOn, expenditureKcal: expenditure.kcal })
            : [],
          slowerPace,
        })),
      );
    }),
  );

const getCurrentDailyGuide = (
  stores: Pick<RecordKindStores, "dailyGuide">,
  goalId: RecordId,
  today: string,
): DailyGuideAmounts => {
  const dailyGuide = stores.dailyGuide.findLatestOfGoalBefore(goalId, addDays(today, 1));
  if (dailyGuide === undefined) {
    throw new Error("今の目標に、当たっている1日の目安が無い");
  }
  return toAmounts(dailyGuide);
};

const offerRests = (
  { goal, deadlineOn }: EasableGoal,
  { startedOn, expenditureKcal }: { startedOn: string; expenditureKcal: number },
): GoalRestOption[] => {
  // 体重の傾向でなく目標体重を渡し、たんぱく質を休む前とそろえる
  const dailyGuide = toAmounts(
    computeDailyGuide({
      expenditureKcal,
      goal: { direction: "maintain", targetWeightKg: goal.targetWeightKg },
    }),
  );
  return goalRestLengths.map((days) => ({
    days,
    resumesOn: addDays(startedOn, days),
    deadlineOn: addDays(deadlineOn, days),
    dailyGuide,
  }));
};

const offerSlowerPace = (
  { startedOn, currentGoal, startingWeightTrend, expenditure }: GoalSetupBasis,
  eased: EasedGoal,
): R.Result<SlowerPace | undefined, never> => {
  const deadlineOn = computeSlowerDeadline({ startedOn, deadlineOn: eased.deadlineOn });
  if (deadlineOn === undefined || startingWeightTrend === undefined || expenditure === undefined) {
    return R.succeed(undefined);
  }
  return R.pipe(
    offerWeightChange(
      { startedOn, currentGoal, startingWeightTrend, expenditure },
      { direction: eased.direction, deadlineOn },
    ),
    R.map(({ evaluateCustomTargetWeight }) =>
      match(evaluateCustomTargetWeight(eased.targetWeightKg))
        .returnType<SlowerPace | undefined>()
        .with({ status: "accepted" }, ({ targetWeightKg, dailyGuide }) =>
          isGentler(eased, dailyGuide)
            ? { targetWeightKg, deadlineOn, dailyGuide: toAmounts(dailyGuide) }
            : undefined,
        )
        .with({ status: "rejected" }, () => undefined)
        .exhaustive(),
    ),
    R.orElse(() => R.succeed(undefined)),
  );
};

// 予定より遅れていると、期限を延ばしても、今より食べる量を減らす（増やす）目安になることがある
const isGentler = (
  { direction, dailyGuide }: EasedGoal,
  { energyKcal }: DailyGuideAmounts,
): boolean =>
  direction === "lose" ? energyKcal > dailyGuide.energyKcal : energyKcal < dailyGuide.energyKcal;

const toAmounts = ({
  energyKcal,
  proteinG,
  fatG,
  carbohydrateG,
}: DailyGuideAmounts): DailyGuideAmounts => ({ energyKcal, proteinG, fatG, carbohydrateG });
