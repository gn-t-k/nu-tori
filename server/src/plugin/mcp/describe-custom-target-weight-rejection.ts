import { match } from "ts-pattern";
import type { CustomTargetWeightRejectionReason } from "../../goal/domain/custom-target-weight-rejection-reason";

export const describeCustomTargetWeightRejection = ({
  reason,
  nearestAcceptedTargetWeightKg,
}: {
  reason: CustomTargetWeightRejectionReason;
  nearestAcceptedTargetWeightKg: number | undefined;
}): string => {
  const cause = match(reason)
    .with("pace_too_fast", () => "期限までの変わり方が速すぎる")
    .with("daily_guide_below_minimum", () => "1日の目安が低くなりすぎる")
    .with("not_on_direction_side", () => "今の体重から見て、選んだ向きの側に無い")
    .exhaustive();
  return `その目標体重は受け付けない（${cause}）。${
    nearestAcceptedTargetWeightKg === undefined
      ? "この期限で受け付ける目標体重は無いので、期限を延ばす。"
      : `この期限で受け付けるいちばん近い目標体重は ${nearestAcceptedTargetWeightKg} kg。`
  }`;
};
