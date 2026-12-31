import { match } from "ts-pattern";
import { z } from "zod";
import type { ComputedDailyGuide } from "../../daily-guide/domain/computed-daily-guide";
import { goalDirections } from "../../goal/domain/goal-direction";
import type { GoalProposals } from "../../goal/domain/goal-offer";
import { proposalPaces } from "../../goal/domain/proposal-pace";
import type { PluginGoalProposals } from "../domain/propose-plugin-goals";
import { describeCustomTargetWeightRejection } from "./describe-custom-target-weight-rejection";
import { describeNutrition, type NutritionContent, nutritionSchema } from "./nutrition-content";

export const goalDirectionSchema = z
  .enum(goalDirections)
  .describe("lose は体重を減らす、maintain は保つ、gain は増やす");

export const goalOptions = ["maintain", ...proposalPaces, "custom"] as const;

export const goalOptionSchema = z
  .enum(goalOptions)
  .describe(
    "gentle はゆるめ、standard は標準、hard はハード、maintain は今の体重を保つ、custom は使う人が決めた目標体重",
  );

const optionSchema = z.object({
  option: goalOptionSchema,
  targetWeightKilograms: z.number(),
  dailyGuide: nutritionSchema.describe("この案に決めたときの1日の目安"),
});

export const goalProposalsSchema = z.object({
  direction: goalDirectionSchema,
  startedOn: z.string().describe("目標を始める日。decide_goal にそのまま渡す"),
  deadlineOn: z.string().nullable(),
  weightTrendKilograms: z.number().describe("計算に使った今の体重（日ごとの揺れをならした値）"),
  expenditureKcal: z.number().describe("計算に使った1日の消費カロリー"),
  options: z.array(optionSchema).describe("出せる案。使う人に見せて選んでもらう"),
  acceptedTargetWeight: z
    .object({ minimumKilograms: z.number(), maximumKilograms: z.number() })
    .nullable()
    .describe("使う人が目標体重を自分で決めるとき、この期限で受け付ける幅"),
  rejectedTargetWeight: z
    .object({ nearestKilograms: z.number().nullable().describe("受け付けるいちばん近い目標体重") })
    .nullable()
    .describe("customTargetWeightKilograms を受け付けないとき"),
});

export type GoalProposalsContent = z.infer<typeof goalProposalsSchema>;

export const toGoalProposalsContent = ({
  proposals: { startedOn, startingWeightTrend, expenditure, plan },
  customTargetWeight,
}: PluginGoalProposals): GoalProposalsContent => ({
  direction: plan.direction,
  startedOn,
  weightTrendKilograms: Math.round(startingWeightTrend.trendKg * 10) / 10,
  expenditureKcal: expenditure.kcal,
  rejectedTargetWeight:
    customTargetWeight?.status === "rejected"
      ? { nearestKilograms: customTargetWeight.nearestAcceptedTargetWeightKg ?? null }
      : null,
  ...toPlanContent(plan),
  ...(customTargetWeight?.status === "accepted"
    ? {
        options: [...toPlanContent(plan).options, toOption("custom", customTargetWeight)],
      }
    : {}),
});

const toPlanContent = (
  plan: GoalProposals["plan"],
): Pick<GoalProposalsContent, "deadlineOn" | "options" | "acceptedTargetWeight"> =>
  match(plan)
    .returnType<ReturnType<typeof toPlanContent>>()
    .with({ direction: "maintain" }, ({ maintenance }) => ({
      deadlineOn: null,
      options: [toOption("maintain", maintenance)],
      acceptedTargetWeight: null,
    }))
    .with(
      { direction: "lose" },
      { direction: "gain" },
      ({ deadlineOn, proposals, acceptedTargetWeightRange }) => ({
        deadlineOn,
        options: proposals.flatMap((proposal) =>
          proposal.status === "offered" ? [toOption(proposal.pace, proposal)] : [],
        ),
        acceptedTargetWeight:
          acceptedTargetWeightRange === undefined
            ? null
            : {
                minimumKilograms: acceptedTargetWeightRange.minimumKg,
                maximumKilograms: acceptedTargetWeightRange.maximumKg,
              },
      }),
    )
    .exhaustive();

const toOption = (
  option: (typeof goalOptions)[number],
  { targetWeightKg, dailyGuide }: { targetWeightKg: number; dailyGuide: ComputedDailyGuide },
): z.infer<typeof optionSchema> => ({
  option,
  targetWeightKilograms: targetWeightKg,
  dailyGuide: toGuideContent(dailyGuide),
});

const toGuideContent = ({
  energyKcal,
  proteinG,
  fatG,
  carbohydrateG,
}: ComputedDailyGuide): NutritionContent => ({
  energy_kcal: energyKcal,
  protein_g: proteinG,
  fat_g: fatG,
  carbohydrate_g: carbohydrateG,
});

export const describeGoalProposals = (
  content: GoalProposalsContent,
  customTargetWeight: PluginGoalProposals["customTargetWeight"],
): string =>
  [
    `目標案（${content.startedOn} から${content.deadlineOn === null ? "" : `、期限 ${content.deadlineOn}`}）。まだ決めていない。`,
    `計算に使った体重: ${content.weightTrendKilograms} kg、1日の消費カロリー: ${content.expenditureKcal} kcal`,
    ...(content.options.length === 0
      ? [
          "この期限では、1日の目安が低くなりすぎるので、出せる案が無い。もっと先の期限でも出なければ、体重を保つ案を勧める。",
        ]
      : content.options.map(
          ({ option, targetWeightKilograms, dailyGuide }) =>
            `- ${optionNames[option]}（${option}）: 目標体重 ${targetWeightKilograms} kg、1日の目安 ${describeNutrition(dailyGuide)}`,
        )),
    ...(customTargetWeight?.status === "rejected"
      ? [describeCustomTargetWeightRejection(customTargetWeight)]
      : []),
    ...(content.acceptedTargetWeight === null
      ? []
      : [
          `自分で決めるなら、目標体重は ${content.acceptedTargetWeight.minimumKilograms}〜${content.acceptedTargetWeight.maximumKilograms} kg。`,
        ]),
    "使う人に伝える: 医療の助言ではありません。持病のある方は、医師に相談してください。",
  ].join("\n");

const optionNames = {
  maintain: "保つ",
  gentle: "ゆるめ",
  standard: "標準",
  hard: "ハード",
  custom: "自分で決めた目標体重",
} as const satisfies Record<(typeof goalOptions)[number], string>;
