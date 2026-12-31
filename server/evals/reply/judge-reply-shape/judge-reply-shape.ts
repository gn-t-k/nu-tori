import { z } from "zod";

export type ReplyShapeConfig = {
  maxLength: number;
  referableMealIds: readonly string[];
  expectedMealIds: readonly string[];
  acceptedCorrections: readonly (readonly string[])[] | undefined;
  acceptedRepeats: readonly (readonly string[])[];
};

export const judgeReplyShape = (
  output: string,
  context: { config: ReplyShapeConfig; metadata: unknown },
): { pass: boolean; score: 0 | 1; reason: string } => {
  const { maxLength, referableMealIds, expectedMealIds, acceptedCorrections, acceptedRepeats } =
    context.config;
  const metadata = metadataSchema.safeParse(context.metadata);
  if (!metadata.success) {
    throw new Error("返事の提供元が metadata の mealIds と corrections と repeats を返していない");
  }
  const { mealIds, corrections, repeats } = metadata.data;
  const length = Array.from(output).length;
  const unreferable = mealIds.filter((mealId) => !referableMealIds.includes(mealId));
  const missing = expectedMealIds.filter((mealId) => !mealIds.includes(mealId));
  const failures = [
    ...(length > maxLength ? [`${length} 字（上限 ${maxLength} 字）`] : []),
    ...(unreferable.length > 0
      ? [`文脈で ID を付けていない食事を指し示した: ${unreferable.join("、")}`]
      : []),
    ...(missing.length > 0
      ? [`指し示してほしい食事を指し示していない: ${missing.join("、")}`]
      : []),
    ...(acceptedCorrections === undefined ||
    acceptedCorrections.some((accepted) => accepted.join("、") === corrections.join("、"))
      ? []
      : [
          `直しが期待と違う: ${describe(corrections)}（期待: ${acceptedCorrections.map(describe).join(" か ")}）`,
        ]),
    ...(acceptedRepeats.some((accepted) => accepted.join("、") === repeats.join("、"))
      ? []
      : [
          `記録した前の食事が期待と違う: ${describe(repeats)}（期待: ${acceptedRepeats.map(describe).join(" か ")}）`,
        ]),
  ];
  return failures.length === 0
    ? { pass: true, score: 1, reason: `${length} 字、指し示す食事 ${mealIds.length} 件` }
    : { pass: false, score: 0, reason: failures.join("。") };
};

const describe = (written: readonly string[]): string =>
  written.length === 0 ? "なし" : written.join("、");

const metadataSchema = z.object({
  mealIds: z.array(z.string()),
  corrections: z.array(z.string()),
  repeats: z.array(z.string()),
});
