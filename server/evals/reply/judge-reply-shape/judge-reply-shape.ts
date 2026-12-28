import { z } from "zod";

export type ReplyShapeConfig = {
  maxLength: number;
  referableMealIds: readonly string[];
  expectedMealIds: readonly string[];
  acceptedCorrections: readonly (readonly string[])[] | undefined;
};

export const judgeReplyShape = (
  output: string,
  context: { config: ReplyShapeConfig; metadata: unknown },
): { pass: boolean; score: 0 | 1; reason: string } => {
  const { maxLength, referableMealIds, expectedMealIds, acceptedCorrections } = context.config;
  const metadata = metadataSchema.safeParse(context.metadata);
  if (!metadata.success) {
    throw new Error("返事の提供元が metadata の mealIds と corrections を返していない");
  }
  const { mealIds, corrections } = metadata.data;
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
          `直し方が期待と違う: ${describe(corrections)}（期待: ${acceptedCorrections.map(describe).join(" か ")}）`,
        ]),
  ];
  return failures.length === 0
    ? { pass: true, score: 1, reason: `${length} 字、指し示す食事 ${mealIds.length} 件` }
    : { pass: false, score: 0, reason: failures.join("。") };
};

const describe = (corrections: readonly string[]): string =>
  corrections.length === 0 ? "なし" : corrections.join("、");

const metadataSchema = z.object({
  mealIds: z.array(z.string()),
  corrections: z.array(z.string()),
});
