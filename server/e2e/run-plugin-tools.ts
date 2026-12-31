import { z } from "zod";
import { addDays } from "../src/domain/add-days";
import { computeCalendarDayInTimeZone } from "../src/domain/compute-calendar-day-in-time-zone";
import { goalProposalsSchema } from "../src/plugin/mcp/goal-proposals-content";
import type { DeviceSession } from "./device-client";

export const runPluginTools = async ({
  callMcp,
  session,
  log,
}: {
  callMcp: (method: string, params?: Record<string, unknown>) => Promise<string>;
  session: DeviceSession;
  log: (message: string) => void;
}): Promise<void> => {
  const callTool = async (name: string, toolArguments: Record<string, unknown> = {}) => {
    const { isError, structuredContent, content } = toolResultSchema.parse(
      JSON.parse(await callMcp("tools/call", { name, arguments: toolArguments })),
    ).result;
    const [{ text }] = content;
    log(`${name} ${JSON.stringify(toolArguments)}\n${text}`);
    if (isError === true) {
      throw new Error(`道具 ${name} が失敗した`);
    }
    return structuredContent;
  };
  const listRecords = async (kind: string) =>
    (await session.pullAllChanges())
      .filter((change) => change.kind === kind)
      .map(({ record }) => record);

  const { results } = foundFoodsSchema.parse(
    await callTool("find_foods", { queries: ["こめ 水稲めし 精白米 うるち米", "しろさけ 焼き"] }),
  );
  const [rice, salmon] = results.map(({ foods }) => foods[0].foodNumber);
  const meal = {
    requestId: "local-check-meal",
    dishes: [
      {
        name: "鮭おにぎり",
        quantity: 2,
        unit: "個",
        ingredients: [
          { name: "ご飯", grams: 200, source: { type: "food_composition", foodNumber: rice } },
          { name: "焼き鮭", grams: 30, source: { type: "food_composition", foodNumber: salmon } },
        ],
      },
    ],
  };
  const recorded = recordedMealSchema.parse(await callTool("record_meal", meal));
  requireEqual("記録した食事の状態", recorded.status, "recorded");
  requireEqual(
    "アプリに届いた食事の ID と入口",
    (await listRecords("meal")).map(({ id, entryMethod }) => [id, entryMethod]),
    [[recorded.meal.mealId, "usual_dish"]],
  );
  requireEqual(
    "アプリに届いた推定の状態",
    (await listRecords("meal_estimation_status")).map(({ status }) => status),
    ["estimated"],
  );
  const retried = recordedMealSchema.parse(await callTool("record_meal", meal));
  requireEqual("やり直した食事", retried, {
    ...retried,
    status: "already_recorded",
    meal: recorded.meal,
  });
  requireEqual("やり直したあとの食事の数", (await listRecords("meal")).length, 1);

  await callTool("delete_meal", { mealId: recorded.meal.mealId });
  requireEqual("消したあとの食事の数", (await listRecords("meal")).length, 0);

  const { weightId } = recordedWeightSchema.parse(
    await callTool("record_weight", { requestId: "local-check-weight", weightKilograms: 65 }),
  );
  await callTool("record_weight", {
    requestId: "local-check-weight-correction",
    weightKilograms: 60.5,
    correctsWeightId: weightId,
  });
  requireEqual(
    "アプリに届いた、言い直したあとの体重",
    (await listRecords("weight_record")).map(({ weightKg }) => weightKg),
    [60.5],
  );
  const { previousWeight } = weightInputSchema.parse(await callTool("show_weight_input"));
  requireEqual("カードの前回の体重", previousWeight.weightKilograms, 60.5);
  const { latestWeight } = todaySchema.parse(await callTool("get_today"));
  requireEqual("今日の状況の最後の体重", latestWeight.weightKilograms, 60.5);

  const deadlineOn = addDays(computeCalendarDayInTimeZone(new Date(), "Asia/Tokyo"), 83);
  const { startedOn, options } = goalProposalsSchema.parse(
    await callTool("propose_goals", { direction: "lose", deadlineOn, bodyData }),
  );
  const standard = options.find(({ option }) => option === "standard");
  requireEqual("標準の案があるか", standard !== undefined, true);
  requireEqual("案を出しただけのときの目標の数", (await listRecords("goal")).length, 0);
  const decision = {
    requestId: "local-check-goal",
    direction: "lose",
    startedOn,
    deadlineOn,
    ...standard,
    bodyData,
  };
  for (const _ of ["初めて", "やり直し"]) {
    const { status } = goalDecisionSchema.parse(await callTool("decide_goal", decision));
    requireEqual("目標を決めた状態", status, "decided");
  }
  requireEqual(
    "アプリに届いた目標",
    (await listRecords("goal")).map(({ targetWeightKg }) => targetWeightKg),
    [standard?.targetWeightKilograms],
  );
  const { dailyGuide } = todayWithGuideSchema.parse(await callTool("get_today"));
  requireEqual("今日の状況の1日の目安", dailyGuide, standard?.dailyGuide);
  log("道具で決めた目標がアプリに届き、今日の状況に1日の目安が出た");

  const card = await callMcp("resources/read", { uri: "ui://nu-tori/weight-card.html" });
  requireEqual("カードの HTML があるか", card.includes("<!doctype html>"), true);
  log("道具で記録した食事と体重がアプリに届き、消した食事が消えた");
};

const bodyData = {
  sex: "female",
  heightCentimeters: 160,
  ageYears: 35,
  activityLevel: "standing",
};

const requireEqual = (what: string, actual: unknown, expected: unknown): void => {
  if (JSON.stringify(actual) !== JSON.stringify(expected)) {
    throw new Error(
      `${what}が ${JSON.stringify(expected)} でなく ${JSON.stringify(actual)} になった`,
    );
  }
};

const toolResultSchema = z.object({
  result: z.object({
    isError: z.boolean().optional(),
    structuredContent: z.unknown().optional(),
    content: z.tuple([z.object({ text: z.string() })]),
  }),
});

const foundFoodsSchema = z.object({
  results: z.array(
    z.object({
      foods: z.tuple([z.object({ foodNumber: z.string() })], z.unknown()),
    }),
  ),
});

const recordedMealSchema = z.object({
  status: z.string(),
  meal: z.looseObject({ mealId: z.string() }),
});

const recordedWeightSchema = z.object({ weightId: z.string() });
const weightSchema = z.object({ weightKilograms: z.number() });
const weightInputSchema = z.object({ previousWeight: weightSchema });
const todaySchema = z.object({ latestWeight: weightSchema });
const goalDecisionSchema = z.object({ status: z.string() });
const todayWithGuideSchema = z.object({ dailyGuide: z.unknown() });
