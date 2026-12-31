import { match } from "ts-pattern";
import type { BodyData } from "../../expenditure-estimate/domain/body-data";
import type { GoalDecisionRequest } from "../../goal/domain/decide-goal";
import type { GoalChoice, ShownGoal } from "../../goal/domain/goal-offer";
import { deriveRecordId } from "./derive-record-id";

export type PluginGoalDecisionRequest = {
  clientId: string;
  requestId: string;
  startedOn: string;
  choice: GoalChoice;
  shown: ShownGoal;
  bodyData: BodyData | undefined;
};

// 開始の日も種に入れる。入れないと、相手の AI が前と同じ requestId で同じ目標を立て直したとき、黙って前の目標を返す
export const composePluginGoalDecision = async (
  { clientId, requestId, startedOn, choice, shown, bodyData }: PluginGoalDecisionRequest,
  timeZone: string,
): Promise<GoalDecisionRequest> => ({
  timeZone,
  bodyData,
  preUseEnergyIntakes: [],
  requestId: await deriveRecordId(
    "goal_decision",
    clientId,
    requestId,
    startedOn,
    toSeed(choice),
    shown.targetWeightKg,
    shown.dailyGuide.energyKcal,
    shown.dailyGuide.proteinG,
    shown.dailyGuide.fatG,
    shown.dailyGuide.carbohydrateG,
  ),
  startedOn,
  choice,
  shown,
  rejectedCustomTargetWeightCount: 0,
});

const toSeed = (choice: GoalChoice): readonly (string | number)[] =>
  match(choice)
    .returnType<readonly (string | number)[]>()
    .with({ type: "maintain" }, ({ type }) => [type])
    .with({ type: "proposal" }, ({ type, direction, deadlineOn, pace }) => [
      type,
      direction,
      deadlineOn,
      pace,
    ])
    .with({ type: "custom" }, ({ type, direction, deadlineOn, targetWeightKg }) => [
      type,
      direction,
      deadlineOn,
      targetWeightKg,
    ])
    .exhaustive();
