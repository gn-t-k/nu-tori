import { type AcceptedRange, isWithinAcceptedRange } from "./is-within-accepted-range";

// 端末と同じ数え方（docs/agents/shared-rules.md）。対になっていないサロゲートは保存で別の字に置き換わるので受け付けない
export const isAcceptableLabel = (
  range: Extract<
    AcceptedRange,
    | "dishNameTrimmedLength"
    | "ingredientNameTrimmedLength"
    | "ingredientUnitTrimmedLength"
    | "ingredientAmountTrimmedLength"
  >,
  label: string,
): boolean =>
  label.isWellFormed() &&
  [label.trim(), label].every((counted) =>
    isWithinAcceptedRange(range, Array.from(counted).length),
  );
