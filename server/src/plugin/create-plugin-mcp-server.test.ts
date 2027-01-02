import { env, runInDurableObject } from "cloudflare:test";
import { drizzle } from "drizzle-orm/durable-sqlite";
import { decodeJwt } from "jose";
import { beforeEach, describe, expect, test, vi } from "vitest";
import type { z } from "zod";
import { mockExchangeAppleAuthorizationCodeOk } from "../auth/exchange-apple-authorization-code/exchange-apple-authorization-code.mock";
import { addDays } from "../domain/add-days";
import { computeCalendarDayInTimeZone } from "../domain/compute-calendar-day-in-time-zone";
import { mockLoadFoodCompositionError } from "../domain/food-composition/load-food-composition.mock";
import { generateRecordId } from "../domain/record-id";
import { durableObjectTables } from "../durable-object/durable-object-tables";
import { getAccountDurableObject } from "../durable-object/get-account-durable-object";
import { durableObjectFactory } from "../durable-object/testing/durable-object-factory";
import { mockCreateEstimationProviderOk } from "../estimation/durable-object/create-estimation-provider/create-estimation-provider.mock";
import { pluginClientDocuments } from "../http/plugin-routes/testing/plugin-client-documents";
import { pluginConnectionFlow } from "../http/plugin-routes/testing/plugin-connection-flow";
import { mockPluginExternalEndpointsOk } from "../http/plugin-routes/testing/plugin-external-endpoints.mock";
import { pullSyncChanges, type PullResult } from "../http/sync-routes/testing/pull-sync-changes";
import { pushSyncWrites } from "../http/sync-routes/testing/push-sync-writes";
import { signInTestAccount } from "../http/testing";
import { createMealWrite } from "../meal/http/testing/create-meal-write";
import { mockCaptureExceptionOk } from "../observability/capture-exception.mock";
import { goalProposalsSchema } from "./mcp/goal-proposals-content";

const { callPluginMcp, callPluginTool, connectPlugin, readMcpResult } = pluginConnectionFlow;

const claude = {
  clientId: pluginClientDocuments.claude.client_id,
  redirectUri: "https://claude.ai/api/mcp/auth_callback",
};

const riceBall = {
  name: "鮭おにぎり",
  quantity: 2,
  unit: "個",
  ingredients: [
    { name: "ご飯", grams: 200, source: { type: "food_composition", foodNumber: "01088" } },
    {
      name: "鮭フレーク",
      grams: 20,
      source: {
        type: "nutrition_label",
        basisGrams: 10,
        nutrients: { energy_kcal: 20, protein_g: 2, fat_g: 1, carbohydrate_g: 0.5 },
      },
    },
  ],
};

const standingBody = {
  sex: "female",
  heightCentimeters: 160,
  ageYears: 35,
  activityLevel: "standing",
};

const riceBallNutrition = { energy_kcal: 352, protein_g: 8, fat_g: 2, carbohydrate_g: 70 };

describe("プラグインの道具", () => {
  let accountId: string;
  let sessionToken: string;
  let accessToken: string;
  let callTool: (
    name: string,
    toolArguments?: Record<string, unknown>,
  ) => ReturnType<typeof callPluginTool>;
  let pullRecords: (kind: string) => Promise<Record<string, unknown>[]>;
  beforeEach(async () => {
    const appleUserId = generateRecordId();
    mockPluginExternalEndpointsOk(appleUserId);
    mockExchangeAppleAuthorizationCodeOk();
    mockCreateEstimationProviderOk();
    ({ sessionToken } = await signInTestAccount(appleUserId));
    accessToken = (await connectPlugin(claude)).access_token;
    accountId = decodeJwt(accessToken).sub ?? "";
    callTool = (name, toolArguments) => callPluginTool(accessToken, name, toolArguments);
    pullRecords = async (kind) =>
      (await (await pullSyncChanges(sessionToken)).json<PullResult>()).changes
        .filter((change) => change.kind === kind)
        .map(({ record }) => record);
  });

  describe("道具の一覧を読んだとき", () => {
    let tools: Record<string, unknown>[];
    beforeEach(async () => {
      ({ tools } = JSON.parse(
        JSON.stringify(await readMcpResult(await callPluginMcp(accessToken, "tools/list"))),
      ));
    });

    test("読むだけ・足す・置き換えるか消すを、相手が見分けられること", () => {
      expect(tools.map(({ name, annotations }) => [name, annotations])).toEqual([
        ["get_today", expect.objectContaining({ readOnlyHint: true, destructiveHint: false })],
        ["find_foods", expect.objectContaining({ readOnlyHint: true, destructiveHint: false })],
        ["record_meal", expect.objectContaining({ readOnlyHint: false, destructiveHint: false })],
        ["delete_meal", expect.objectContaining({ readOnlyHint: false, destructiveHint: true })],
        [
          "show_weight_input",
          expect.objectContaining({ readOnlyHint: true, destructiveHint: false }),
        ],
        ["record_weight", expect.objectContaining({ readOnlyHint: false, destructiveHint: false })],
        ["propose_goals", expect.objectContaining({ readOnlyHint: true, destructiveHint: false })],
        ["decide_goal", expect.objectContaining({ readOnlyHint: false, destructiveHint: true })],
      ]);
    });

    test("体重の記録を、相手の AI とカードの両方から呼べること", () => {
      expect(tools.map(({ _meta }) => _meta).filter((meta) => meta !== undefined)).toEqual([
        { ui: { resourceUri: "ui://nu-tori/weight-card.html", visibility: ["model"] } },
        { ui: { visibility: ["model", "app"] } },
      ]);
    });
  });

  describe("食品を2つの語で探したとき", () => {
    test("語ごとに、番号と名前と 100 g あたりの栄養の候補を返すこと", async () => {
      const { structuredContent, text } = await callTool("find_foods", {
        queries: ["こめ 水稲めし 精白米", "zzzz"],
      });
      expect(structuredContent).toMatchObject({
        results: [
          {
            query: "こめ 水稲めし 精白米",
            foods: expect.arrayContaining([
              {
                foodNumber: "01088",
                name: "こめ ［水稲めし］ 精白米 うるち米",
                per100Grams: { energy_kcal: 156, protein_g: 2, fat_g: 0.2, carbohydrate_g: 34.6 },
              },
            ]),
          },
          { query: "zzzz", foods: [] },
        ],
      });
      expect(text).toContain("- 01088 こめ ［水稲めし］ 精白米 うるち米: 156 kcal");
      expect(text).toContain("「zzzz」の候補（100 g あたり）: なし");
    });
  });

  describe("1日の目安がある人が、食事を記録したとき", () => {
    let recorded: Awaited<ReturnType<typeof callPluginTool>>;
    beforeEach(async () => {
      await createDailyGuide(accountId, 300);
      recorded = await callTool("record_meal", { requestId: "meal-1", dishes: [riceBall] });
    });

    test("記録した栄養と、今日の合計・目安・残りを返すこと", () => {
      expect(recorded).toMatchObject({
        isError: false,
        structuredContent: {
          status: "recorded",
          meal: { dishes: [{ name: "鮭おにぎり", nutrition: riceBallNutrition }] },
          today: {
            timeZone: "Asia/Tokyo",
            total: riceBallNutrition,
            dailyGuide: { energy_kcal: 300 },
            remaining: { energy_kcal: -52 },
            standing: { energy_kcal: "over" },
          },
        },
      });
      expect(recorded.text).toContain("目安との差: カロリーは 52 kcal 超えている、");
    });

    test("アプリに、推定済みの食事として届くこと", async () => {
      expect([
        await pullRecords("meal"),
        await pullRecords("meal_estimation_status"),
        await pullRecords("dish"),
      ]).toMatchObject([
        [{ entryMethod: "usual_dish" }],
        [{ status: "estimated" }],
        [{ name: "鮭おにぎり" }],
      ]);
    });

    test("同じ要求をやり直すと、増やさずに、前の食事を返すこと", async () => {
      const retried = await callTool("record_meal", { requestId: "meal-1", dishes: [riceBall] });
      expect([readMealId(retried), retried.structuredContent]).toEqual([
        readMealId(recorded),
        expect.objectContaining({ status: "already_recorded" }),
      ]);
      expect(await pullRecords("meal")).toHaveLength(1);
    });

    test("消すと、合計から外れ、もう一度消しても失敗にしないこと", async () => {
      const mealId = readMealId(recorded);
      expect((await callTool("delete_meal", { mealId })).structuredContent).toMatchObject({
        status: "deleted",
        today: { total: { energy_kcal: 0 } },
      });
      expect((await callTool("delete_meal", { mealId })).structuredContent).toMatchObject({
        status: "already_deleted",
      });
      expect(await pullRecords("meal")).toEqual([]);
    });

    test("消したあとに同じ要求をやり直すと、記録せず、新しい requestId が要ると伝えること", async () => {
      await callTool("delete_meal", { mealId: readMealId(recorded) });
      const retried = await callTool("record_meal", { requestId: "meal-1", dishes: [riceBall] });
      expect(retried).toMatchObject({
        isError: true,
        text: expect.stringContaining("新しい requestId"),
      });
    });
  });

  describe("前の日の食事を、現地の日時で記録したとき", () => {
    test("その日時で記録し、今日の合計に入っていないと伝えること", async () => {
      const recorded = await callTool("record_meal", {
        requestId: "meal-1",
        eatenAt: "2026-01-02T08:15",
        dishes: [riceBall],
      });
      expect(recorded.structuredContent).toMatchObject({ meal: { eatenAt: "2026-01-02T08:15" } });
      expect(recorded.text).toContain("今日の食事ではないので");
      expect(await pullRecords("meal")).toMatchObject([
        { eatenAt: Date.parse("2026-01-02T08:15:00+09:00") },
      ]);
    });
  });

  describe("受け付けられない値が混じる食事が届いたとき", () => {
    test("どの料理のどの材料をどう直すかを全部伝え、何も記録しないこと", async () => {
      const refused = await callTool("record_meal", {
        requestId: "meal-1",
        eatenAt: "2026-01-02T08:15:00Z",
        dishes: [
          {
            ...riceBall,
            quantity: 0,
            ingredients: [
              {
                name: "ご飯",
                grams: -1,
                source: { type: "food_composition", foodNumber: "99999" },
              },
            ],
          },
        ],
      });
      expect(refused.isError).toBe(true);
      expect(refused.text.split("\n")).toEqual([
        "記録しなかった。次を直して、もう一度送る。",
        expect.stringMatching(/^- eatenAt は、.*2026-12-30T08:15 の形/u),
        "- 料理1「鮭おにぎり」: quantity は 0 より大きい数にする。",
        "- 料理1「鮭おにぎり」の材料1「ご飯」: grams は 0 より大きく 10000 以下の数にする。",
        expect.stringMatching(
          /^- 料理1「鮭おにぎり」の材料1「ご飯」: 食品番号 99999 は成分表に無い/u,
        ),
      ]);
      expect(await pullRecords("meal")).toEqual([]);
    });
  });

  describe("アプリで記録した、推定を待つ食事があるとき", () => {
    let mealId: string;
    beforeEach(async () => {
      const write = createMealWrite();
      await pushSyncWrites(sessionToken, { writes: [write] });
      mealId = String((await pullRecords("meal"))[0]?.["id"]);
    });

    test("今日の合計を出さず、理由を伝えること", async () => {
      const today = await callTool("get_today");
      expect(today.structuredContent).toMatchObject({
        meals: [{ mealId, dishes: null, total: null }],
        total: null,
        remaining: null,
        standing: null,
      });
      expect(today.text).toContain("栄養の分からない食事（推定中など）があるので、まだ出せない");
    });

    test("消さずに、アプリで消すよう伝えること", async () => {
      expect(await callTool("delete_meal", { mealId })).toMatchObject({
        isError: true,
        text: expect.stringContaining("アプリで消す"),
      });
      expect(await pullRecords("meal")).toHaveLength(1);
    });
  });

  describe("無い mealId と、ID の形でない mealId を消そうとしたとき", () => {
    test("どちらも、食事が無いと伝えること", async () => {
      const unknownMeal = await callTool("delete_meal", { mealId: generateRecordId() });
      const malformed = await callTool("delete_meal", { mealId: "昼ごはん" });
      expect([unknownMeal, malformed]).toEqual([
        expect.objectContaining({
          isError: true,
          text: expect.stringContaining("その mealId の食事は無い"),
        }),
        unknownMeal,
      ]);
    });
  });

  describe("体重を記録したとき", () => {
    let recorded: Awaited<ReturnType<typeof callPluginTool>>;
    beforeEach(async () => {
      recorded = await callTool("record_weight", { requestId: "weight-1", weightKilograms: 60.5 });
    });

    test("アプリに届き、今日の状況の最後の体重になること", async () => {
      expect(await pullRecords("weight_record")).toMatchObject([{ weightKg: 60.5 }]);
      expect((await callTool("get_today")).structuredContent).toMatchObject({
        latestWeight: { weightKilograms: 60.5 },
      });
    });

    test("返した weightId で言い直すと、その体重を直し、増やさないこと", async () => {
      const { weightId } = JSON.parse(JSON.stringify(recorded.structuredContent));
      const corrected = await callTool("record_weight", {
        requestId: "weight-2",
        weightKilograms: 60.2,
        correctsWeightId: weightId,
      });
      expect(corrected).toMatchObject({
        isError: false,
        structuredContent: { status: "recorded", weightId },
        text: expect.stringContaining("60.2 kg に直した"),
      });
      expect(await pullRecords("weight_record")).toMatchObject([{ weightKg: 60.2 }]);
    });

    test("無い体重と、ID の形でない値を直そうとすると、体重が無いと伝えること", async () => {
      const unknownWeight = await callTool("record_weight", {
        requestId: "weight-2",
        weightKilograms: 60,
        correctsWeightId: generateRecordId(),
      });
      const malformed = await callTool("record_weight", {
        requestId: "weight-2",
        weightKilograms: 60,
        correctsWeightId: "今朝の体重",
      });
      expect([unknownWeight, malformed]).toEqual([
        expect.objectContaining({
          isError: true,
          text: expect.stringContaining("その correctsWeightId の体重は無い"),
        }),
        unknownWeight,
      ]);
    });

    test("先の日時の体重は、今の日時を伝えて断ること", async () => {
      expect(
        await callTool("record_weight", {
          requestId: "weight-2",
          weightKilograms: 60,
          measuredAt: "2099-01-01T08:15",
        }),
      ).toMatchObject({
        isError: true,
        text: expect.stringMatching(/measuredAt は、今（\d{4}-.+）より先になっている/u),
      });
    });

    test("入力カードに、その体重と、出すたびに違う requestId を渡すこと", async () => {
      const first = await callTool("show_weight_input");
      const second = await callTool("show_weight_input");
      expect(first.structuredContent).toMatchObject({ previousWeight: { weightKilograms: 60.5 } });
      expect(first.structuredContent).not.toEqual(second.structuredContent);
    });

    test("範囲の外の体重は、直し方を伝えて記録しないこと", async () => {
      expect(
        await callTool("record_weight", { requestId: "weight-2", weightKilograms: 605 }),
      ).toMatchObject({ isError: true, text: expect.stringContaining("20〜300") });
      expect(await pullRecords("weight_record")).toHaveLength(1);
    });
  });

  describe("体重の記録が無い人が、目標案を求めたとき", () => {
    test("先に体重を記録するよう伝えること", async () => {
      expect(
        await callTool("propose_goals", { direction: "maintain", bodyData: standingBody }),
      ).toMatchObject({ isError: true, text: expect.stringContaining("record_weight") });
    });
  });

  describe("体重を記録した人が、目標を決めるとき", () => {
    let deadlineOn: string;
    beforeEach(async () => {
      await callTool("record_weight", { requestId: "weight-1", weightKilograms: 72.4 });
      deadlineOn = addDays(computeCalendarDayInTimeZone(new Date(), "Asia/Tokyo"), 83);
    });

    test("体の情報が無いと、使う人に尋ねるよう伝えること", async () => {
      expect(await callTool("propose_goals", { direction: "lose", deadlineOn })).toMatchObject({
        isError: true,
        text: expect.stringContaining("性別・身長・歳・ふだんの動き"),
      });
    });

    test("期限の無い減量は、直し方を伝えて断ること", async () => {
      expect(await callTool("propose_goals", { direction: "lose" })).toMatchObject({
        isError: true,
        text: expect.stringContaining("28〜182 日目"),
      });
    });

    test("日付でない期限は、直し方を伝えて断ること", async () => {
      expect(
        await callTool("propose_goals", { direction: "lose", deadlineOn: "3か月後" }),
      ).toMatchObject({
        isError: true,
        text: expect.stringContaining("28〜182 日目"),
      });
    });

    test("遠すぎる期限は、直し方を伝えて断ること", async () => {
      expect(
        await callTool("propose_goals", {
          direction: "lose",
          deadlineOn: "2099-01-01",
          bodyData: standingBody,
        }),
      ).toMatchObject({
        isError: true,
        text: expect.stringContaining("28〜182 日目"),
      });
    });

    test("期限のある維持は、直し方を伝えて断ること", async () => {
      expect(
        await callTool("propose_goals", { direction: "maintain", deadlineOn: "2099-01-01" }),
      ).toMatchObject({
        isError: true,
        text: expect.stringContaining("deadlineOn と customTargetWeightKilograms を付けない"),
      });
    });

    test("範囲の外の身長は、直し方を伝えて断ること", async () => {
      expect(
        await callTool("propose_goals", {
          direction: "maintain",
          bodyData: { ...standingBody, heightCentimeters: 1.6 },
        }),
      ).toMatchObject({
        isError: true,
        text: expect.stringContaining("heightCentimeters は 100〜250"),
      });
    });

    test("受け付けない目標体重を渡すと、案と一緒に、いちばん近い目標体重を伝えること", async () => {
      const proposed = await callTool("propose_goals", {
        direction: "lose",
        deadlineOn,
        customTargetWeightKilograms: 40,
        bodyData: standingBody,
      });
      expect(proposed.structuredContent).toMatchObject({
        rejectedTargetWeight: { nearestKilograms: expect.any(Number) },
      });
      expect(proposed.text).toMatch(
        /その目標体重は受け付けない.+いちばん近い目標体重は [\d.]+ kg/u,
      );
    });

    test("維持の案を決めると、期限の無い目標になること", async () => {
      const { structuredContent } = await callTool("propose_goals", {
        direction: "maintain",
        bodyData: standingBody,
      });
      const {
        startedOn,
        deadlineOn: noDeadline,
        options,
      } = goalProposalsSchema.parse(structuredContent);
      expect(
        await callTool("decide_goal", {
          requestId: "goal-1",
          direction: "maintain",
          startedOn,
          deadlineOn: noDeadline,
          ...options[0],
          bodyData: standingBody,
        }),
      ).toMatchObject({
        structuredContent: {
          status: "decided",
          goal: { direction: "maintain", deadlineOn: null },
        },
      });
    });

    describe("減量の案を見たあと", () => {
      let proposed: Awaited<ReturnType<typeof callPluginTool>>;
      let decideArguments: Record<string, unknown>;
      let standard: z.infer<typeof goalProposalsSchema>["options"][number];
      beforeEach(async () => {
        proposed = await callTool("propose_goals", {
          direction: "lose",
          deadlineOn,
          customTargetWeightKilograms: 70,
          bodyData: standingBody,
        });
        const { startedOn, options } = goalProposalsSchema.parse(proposed.structuredContent);
        const found = options.find(({ option }) => option === "standard");
        if (found === undefined) {
          throw new Error("標準の案が無い");
        }
        standard = found;
        decideArguments = {
          requestId: "goal-1",
          direction: "lose",
          startedOn,
          deadlineOn,
          ...standard,
          bodyData: standingBody,
        };
      });

      test("自分で決めた目標体重を足した4つの案と、医療の助言でないことを伝えること", () => {
        expect(proposed.structuredContent).toMatchObject({
          options: [
            { option: "gentle" },
            { option: "standard" },
            { option: "hard" },
            { option: "custom", targetWeightKilograms: 70 },
          ],
        });
        expect(proposed.text).toContain("医療の助言ではありません。");
      });

      test("標準の案を決めると、1日の目安と今の目標が今日の状況に出ること", async () => {
        const decided = await callTool("decide_goal", decideArguments);
        expect(decided.structuredContent).toMatchObject({ status: "decided" });
        expect((await callTool("get_today")).structuredContent).toMatchObject({
          dailyGuide: standard.dailyGuide,
          remaining: standard.dailyGuide,
          standing: {
            energy_kcal: "below",
            protein_g: "below",
            fat_g: "below",
            carbohydrate_g: "below",
          },
          goal: {
            direction: "lose",
            targetWeightKilograms: standard.targetWeightKilograms,
            deadlineOn,
            restResumesOn: null,
          },
        });
      });

      test("目標を休み中なら、体重を保つ量の目安と、戻る日を今日の状況に出すこと", async () => {
        await callTool("decide_goal", decideArguments);
        const today = computeCalendarDayInTimeZone(new Date(), "Asia/Tokyo");
        await runInDurableObject(getAccountDurableObject(env, accountId), async (_, state) => {
          const database = drizzle(state.storage, { schema: durableObjectTables });
          const goal = database.select().from(durableObjectTables.goals).get();
          if (goal === undefined) {
            throw new Error("前提: 目標がある");
          }
          await durableObjectFactory(database).goalRests.create({
            goalId: goal.id,
            startedOn: today,
            days: 7,
            energyKcal: 2345,
          });
        });

        const resumesOn = addDays(today, 7);
        expect(await callTool("get_today")).toMatchObject({
          structuredContent: {
            dailyGuide: { energy_kcal: 2345 },
            goal: { deadlineOn: addDays(deadlineOn, 7), restResumesOn: resumesOn },
          },
          text: expect.stringContaining(`いまは休み中で、${resumesOn} に戻る`),
        });
      });

      test("見せた値と違う値を渡すと、決めずに、計算し直した案を返すこと", async () => {
        const answered = await callTool("decide_goal", {
          ...decideArguments,
          dailyGuide: { ...standard.dailyGuide, energy_kcal: 1000 },
        });
        expect(answered).toMatchObject({
          isError: false,
          structuredContent: {
            status: "recalculated",
            goal: null,
            newProposals: { options: [{}, { dailyGuide: standard.dailyGuide }, {}] },
          },
          text: expect.stringContaining("まだ決めていない"),
        });
      });

      test("受け付けない目標体重を渡すと、決めずに、いちばん近い目標体重を返すこと", async () => {
        const answered = await callTool("decide_goal", {
          ...decideArguments,
          option: "custom",
          targetWeightKilograms: 40,
        });
        expect(answered.structuredContent).toMatchObject({
          status: "target_weight_rejected",
          goal: null,
          nearestTargetWeightKilograms: expect.any(Number),
        });
      });

      test("向きと合わない案を渡すと、返した値をそのまま渡すよう伝えること", async () => {
        expect(
          await callTool("decide_goal", { ...decideArguments, option: "maintain" }),
        ).toMatchObject({ isError: true, text: expect.stringContaining("そのまま渡す") });
      });

      test("別の目標に替わったあとに前の要求をやり直すと、替わっていると伝えること", async () => {
        await callTool("decide_goal", decideArguments);
        await callTool("decide_goal", {
          ...decideArguments,
          requestId: "goal-2",
          ...goalProposalsSchema
            .parse(
              (await callTool("propose_goals", { direction: "lose", deadlineOn }))
                .structuredContent,
            )
            .options.find(({ option }) => option === "gentle"),
        });
        expect(await callTool("decide_goal", decideArguments)).toMatchObject({
          isError: true,
          text: expect.stringContaining("別の目標に替わっている"),
        });
      });
    });
  });

  describe("カードを読んだとき", () => {
    test("外を読みに行かない HTML を1枚返すこと", async () => {
      const result = await readMcpResult(
        await callPluginMcp(accessToken, "resources/read", {
          uri: "ui://nu-tori/weight-card.html",
        }),
      );
      expect(result).toMatchObject({
        contents: [
          {
            mimeType: "text/html;profile=mcp-app",
            text: expect.not.stringMatching(/https?:|<link|src=/u),
            _meta: { ui: { csp: { connectDomains: [], resourceDomains: [] } } },
          },
        ],
      });
    });
  });

  describe("2026-07-28 の版の客が、握手なしで呼んだとき", () => {
    test("同じ道具に答えること", async () => {
      const response = await callPluginMcp(
        accessToken,
        "tools/call",
        {
          name: "record_meal",
          arguments: { requestId: "meal-1", dishes: [riceBall] },
          _meta: {
            "io.modelcontextprotocol/protocolVersion": "2026-07-28",
            "io.modelcontextprotocol/clientCapabilities": {},
            "io.modelcontextprotocol/clientInfo": { name: "test", version: "1" },
          },
        },
        {
          "mcp-protocol-version": "2026-07-28",
          "mcp-method": "tools/call",
          "mcp-name": "record_meal",
        },
      );
      expect(await readMcpResult(response)).toMatchObject({
        resultType: "complete",
        structuredContent: { status: "recorded" },
      });
    });
  });

  describe("道具の中で例外が起きたとき", () => {
    let captureExceptionSpy: ReturnType<typeof mockCaptureExceptionOk>;
    beforeEach(() => {
      captureExceptionSpy = mockCaptureExceptionOk();
      mockLoadFoodCompositionError(new Error("内側の事情"));
    });

    test("Sentry に送り、相手には例外の文を見せずに、やり直し方を伝えること", async () => {
      const failed = await callTool("find_foods", { queries: ["こめ"] });
      expect(failed).toMatchObject({ isError: true, text: expect.stringContaining("やり直す") });
      expect(failed.text).not.toContain("内側の事情");
      expect(captureExceptionSpy).toHaveBeenCalledTimes(1);
    });
  });

  describe("食事と体重を記録し、目標案を求めて、断られもしたとき", () => {
    let logSpy: ReturnType<typeof spyConsoleLog>;
    beforeEach(async () => {
      logSpy = spyConsoleLog();
      await callTool("record_meal", { requestId: "meal-1", dishes: [riceBall] });
      await callTool("record_weight", { requestId: "weight-1", weightKilograms: 605.5 });
      await callTool("record_weight", { requestId: "weight-2", weightKilograms: 72.4 });
      await callTool("propose_goals", {
        direction: "maintain",
        bodyData: { ...standingBody, heightCentimeters: 163.7 },
      });
    });

    test("ログに、道具の名前と成否を出し、食べたもの・体重・体の情報を出さないこと", () => {
      const logged = logSpy.mock.calls.map(([entry]) => entry);
      expect(logged.filter(({ route }) => route === "plugin_tool")).toMatchObject([
        { tool: "record_meal", succeeded: true },
        { tool: "record_weight", succeeded: false },
        { tool: "record_weight", succeeded: true },
        { tool: "propose_goals", succeeded: true },
      ]);
      expect(JSON.stringify(logged)).not.toMatch(/鮭|ご飯|605\.5|01088|72\.4|163\.7|female/u);
    });
  });
});

const spyConsoleLog = () => vi.spyOn(console, "log").mockImplementation(() => {});

const readMealId = ({ structuredContent }: { structuredContent?: unknown }): string => {
  const { meal } = JSON.parse(JSON.stringify(structuredContent));
  return meal.mealId;
};

const createDailyGuide = (accountId: string, energyKcal: number) =>
  runInDurableObject(getAccountDurableObject(env, accountId), async (_, state) => {
    const factory = durableObjectFactory(drizzle(state.storage, { schema: durableObjectTables }));
    const startedOn = computeCalendarDayInTimeZone(new Date(), "Asia/Tokyo");
    const goal = await factory.goals.create({ startedOn });
    await factory.dailyGuides.create({
      goalId: goal.id,
      effectiveOn: startedOn,
      energyKcal,
      proteinG: 100,
      fatG: 50,
      carbohydrateG: 210,
    });
  });
