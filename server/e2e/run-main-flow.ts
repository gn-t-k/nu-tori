import { isDeepStrictEqual } from "node:util";
import { z } from "zod";
import {
  type Change,
  type DeviceClient,
  type DeviceSession,
  createDeviceClient,
} from "./device-client";
import { createWeightWrite } from "./create-weight-write";
import { computeTodayOfStartedOn } from "./compute-today-of-started-on";
import { decideStandardLoseGoal } from "./decide-standard-lose-goal";
import { expiredAccountAgeDays } from "./expired-account-age-days";
import { readFreeTrialLastDay } from "./read-free-trial-last-day";
import { requireFreeTrialEnded } from "./require-free-trial-ended";
import { sampleBodyData } from "./sample-body-data";
import { mealTextBody } from "./meal-text-body";
import { addDays } from "../src/domain/add-days";
import { computeCalendarDayInTimeZone } from "../src/domain/compute-calendar-day-in-time-zone";
import { computeStartOfWeek } from "../src/domain/compute-start-of-week";
import { millisecondsPerDay } from "../src/domain/milliseconds-per-day";
import { generateRecordId } from "../src/domain/record-id";
import { goalSetupPreviewSchema } from "../src/http/goal-setup-routes/goal-setup-preview-schema";
import { replyStreamEventSchema } from "../src/http/reply-stream-routes/reply-stream-event-schema";

const conversationTextBody = "今日はよく歩いたので、少し脚が疲れた";

export const runMainFlow = async (mainFlowOptions: MainFlowOptions): Promise<void> => {
  const options: Flow = {
    ...mainFlowOptions,
    client: createDeviceClient({ ...mainFlowOptions, deviceId: generateRecordId() }),
  };
  const session = await options.client.signIn();
  options.log("サインインした");
  await withAccountDeletion(options, session, () => runFreeTrialFlow(options, session));
  options.log("アカウントを削除した");
  await requireSessionRevoked(session);

  const expiredSession = await options.client.signIn(
    new Date(Date.now() - expiredAccountAgeDays * millisecondsPerDay),
  );
  options.log(`${expiredAccountAgeDays}日前に使い始めたことにしてサインインした`);
  await withAccountDeletion(options, expiredSession, () =>
    runExpiredFreeTrialFlow(options, expiredSession),
  );
  options.log("無料体験の終わったアカウントを削除した");
};

const runFreeTrialFlow = async (options: Flow, session: DeviceSession): Promise<void> => {
  const freeTrialLastDay = await readFreeTrialLastDay(session);
  if (freeTrialLastDay === undefined || freeTrialLastDay < computeTodayOfStartedOn()) {
    throw new Error(
      `作ったばかりのアカウントが無料体験中でない（最後の日: ${freeTrialLastDay ?? "なし"}）`,
    );
  }
  options.log("無料体験中のアカウントだった");
  const goalDecidedAt = new Date(Date.now() - 7 * millisecondsPerDay);
  await session.pushAppliedWrites([
    createWeightWrite(goalDecidedAt.getTime() - 60_000, options.client.timeZone),
  ]);
  options.log("7日前の体重を記録した");
  const goalId = await decideGoal(options, session, goalDecidedAt);
  await requirePulledWeeklyReview(options, session, goalId);
  const mealId = await sendPhotographedMeal(options, session);
  options.log("写真の食事を送った");
  const { dishIds, ingredientCount } = await waitForEstimation(options, session, mealId);
  options.log(`推定できた（料理 ${dishIds.length}、材料 ${ingredientCount}）`);
  await renameEstimatedDish(session, dishIds[0]);
  options.log("推定でできた料理の名前を直した");
  const mealTextId = await sendText(session, mealTextBody);
  options.log("食事の文章を送った");
  const writtenMeal = await waitForWrittenMealEstimation(options, session, mealTextId);
  options.log(
    `文章の食事が推定できた（料理 ${writtenMeal.dishIds.length}、材料 ${writtenMeal.ingredientCount}）`,
  );
  const conversationTextId = await sendText(session, conversationTextBody);
  options.log("会話の文章を送った");
  const streamedReply = await watchReply(options, session, conversationTextId);
  options.log(`見守る要求で返事が届いた（流れた分 ${streamedReply.textDeltaCount}）`);
  await requirePulledReply(session, conversationTextId, streamedReply);
  options.log("取りに行くで返事が届いた");
};

const runExpiredFreeTrialFlow = async (options: Flow, session: DeviceSession): Promise<void> => {
  await requireFreeTrialEnded(session);
  options.log("無料体験の終わったアカウントだった");
  const mealId = await sendPhotographedMeal(options, session);
  options.log("無料体験の終わったアカウントで写真の食事を送った");
  await waitForChanges(options, session, {
    goal: "サブスクリプションを待っている",
    timeoutMs: options.estimationTimeoutMs,
    inspect: (changes): Inspection<undefined> => {
      const status = findEstimationStatus(changes, mealId) ?? "未取得";
      if (status === "awaiting_subscription") {
        return { done: undefined };
      }
      if (status !== "awaiting_photos" && status !== "estimating") {
        throw new Error(`サブスクリプションを待っているにならず、${status} で終わった`);
      }
      return { waiting: status };
    },
  });
  options.log("推定がサブスクリプションを待っているになった");
};

const withAccountDeletion = async (
  options: Flow,
  session: DeviceSession,
  flow: () => Promise<void>,
): Promise<void> => {
  try {
    await flow();
  } catch (error) {
    await session.deleteAccount().catch((deletionError: unknown) => {
      options.log(`アカウントの削除にも失敗した: ${describeError(deletionError)}`);
    });
    throw error;
  }
  await session.deleteAccount();
};

const requireSessionRevoked = async (session: DeviceSession) => {
  const status = await session.probeSessionStatusCode();
  if (status !== 401) {
    throw new Error(`アカウントを削除したあとも、セッションが使えた（状態コード ${status}）`);
  }
};

const decideGoal = async (
  options: Flow,
  session: DeviceSession,
  decidedAt: Date,
): Promise<string> => {
  const preview = goalSetupPreviewSchema.parse(
    await session.postGoalSetup("preview", { direction: "lose" }, decidedAt),
  );
  if (preview.canBackCalculate !== false) {
    throw new Error(
      `食べた量の記録が無いのに、目標の下見が逆算できると答えた（canBackCalculate: ${String(preview.canBackCalculate)}）`,
    );
  }
  const previewWithBodyData = goalSetupPreviewSchema.parse(
    await session.postGoalSetup(
      "preview",
      { direction: "lose", bodyData: sampleBodyData },
      decidedAt,
    ),
  );
  if (previewWithBodyData.canOfferLoseProposals !== true) {
    throw new Error(
      `身体データを添えても、目標の下見が減量の案を出せると答えなかった（canOfferLoseProposals: ${String(previewWithBodyData.canOfferLoseProposals)}）`,
    );
  }
  options.log("目標の下見で、逆算できず、身体データを添えると減量の案を出せると答えた");

  const decidedOn = computeCalendarDayInTimeZone(decidedAt, options.client.timeZone);
  const { proposals, decisionRequest, decision, decided } = await decideStandardLoseGoal(session, {
    decidedAt,
    deadlineOn: addDays(decidedOn, 90),
  });
  options.log(`目標案を受け取った（推定消費カロリーの出どころ ${proposals.expenditureSource}）`);
  const decidedKinds = decided.changes.map(({ kind }) => kind);
  if (decidedKinds.join("・") !== "goal・daily_guide・expenditure_estimate") {
    throw new Error(`決めた記録の並びが違う（${decidedKinds.join("・")}）`);
  }
  options.log(`7日前に目標を決めた（${decidedKinds.join("・")}）`);

  const resent = await session.postGoalSetup("decisions", decisionRequest, decidedAt);
  if (!isDeepStrictEqual(resent, decision)) {
    throw new Error("同じ要求の ID の再送が、初めの応答と違う応答で返った");
  }
  options.log("同じ要求の ID の再送が、同じ応答で返った");

  const pulled = await session.pullAllChanges();
  for (const change of decided.changes) {
    const pulledRecord = pulled
      .filter(({ kind, recordId }) => kind === change.kind && recordId === change.recordId)
      .at(-1)?.record;
    if (pulledRecord === undefined) {
      throw new Error(`決めた ${change.kind} の記録が、取りに行く応答に無い`);
    }
    if (!isDeepStrictEqual(pulledRecord, change.record)) {
      throw new Error(`取りに行った ${change.kind} の記録が、決めた応答の記録と食い違う`);
    }
  }
  options.log("取りに行くで目標と1日の目安と推定消費カロリーが届いた");
  const goalId = decided.changes.find(({ kind }) => kind === "goal")?.recordId;
  if (goalId === undefined) {
    throw new Error("決めた記録に目標が無い");
  }
  return goalId;
};

const requirePulledWeeklyReview = async (
  options: Flow,
  session: DeviceSession,
  goalId: string,
): Promise<void> => {
  const thisMonday = computeStartOfWeek(
    computeCalendarDayInTimeZone(new Date(), options.client.timeZone),
  );
  const weeklyReviews = (await session.pullAllChanges())
    .filter(({ kind }) => kind === "weekly_review")
    .map(({ record }) =>
      z
        .object({
          effectiveOn: z.string(),
          deferral: z.object({ reason: z.string(), goalId: z.string() }).optional(),
          review: z.object({ mainReason: z.string() }).optional(),
        })
        .parse(record),
    );
  const weeklyReview = weeklyReviews.find(({ effectiveOn }) => effectiveOn === thisMonday);
  if (weeklyReview === undefined) {
    throw new Error(
      `今週の月曜（${thisMonday}）の週の見直しが、取りに行く応答に無い（届いた週: ${weeklyReviews.map(({ effectiveOn }) => effectiveOn).join("・") || "なし"}）`,
    );
  }
  if (weeklyReview.deferral !== undefined && weeklyReview.deferral.goalId !== goalId) {
    throw new Error("見送った週の見直しが、決めた目標と違う目標に当たっている");
  }
  options.log(
    weeklyReview.deferral === undefined
      ? "取りに行くで週の見直しが届いた（見直せた）"
      : `取りに行くで週の見直しが届いた（見送りの理由 ${weeklyReview.deferral.reason}）`,
  );
};

const sendPhotographedMeal = async (options: Flow, session: DeviceSession): Promise<string> => {
  const mealId = generateRecordId();
  const photoId = generateRecordId();
  const now = Date.now();
  await session.pushAppliedWrites([
    {
      id: generateRecordId(),
      type: "create_meal",
      meal: {
        id: mealId,
        eatenAt: now - 60_000,
        eatenAtUtcOffsetSeconds: 32_400,
        sentAt: now,
        sentTimeZone: "Asia/Tokyo",
        entryMethod: "captured",
        photos: [{ id: photoId }],
      },
    },
  ]);
  const response = await session.call("PUT", `/v1/meal-photos/${photoId}`, {
    headers: { "content-type": "image/jpeg" },
    body: options.photo,
  });
  if (response.status !== 204) {
    throw new Error(`写真を送れなかった（状態コード ${response.status}）`);
  }
  return mealId;
};

const waitForEstimation = (
  options: Flow,
  session: DeviceSession,
  mealId: string,
): Promise<{ dishIds: [string, ...string[]]; ingredientCount: number }> =>
  waitForChanges(options, session, {
    goal: "推定できた",
    timeoutMs: options.estimationTimeoutMs,
    inspect: (changes) => inspectEstimation(session, changes, mealId),
  });

const waitForWrittenMealEstimation = (
  options: Flow,
  session: DeviceSession,
  sentTextId: string,
): Promise<{ dishIds: [string, ...string[]]; ingredientCount: number }> =>
  waitForChanges(options, session, {
    goal: "文章の食事が推定できた",
    timeoutMs: options.estimationTimeoutMs,
    inspect: (changes) => {
      const classification = findSentTextStatus(changes, sentTextId)?.classification ?? "未取得";
      if (classification !== "meal") {
        if (classification !== "pending" && classification !== "未取得") {
          throw new Error(`食事の文章が ${classification} と読み分けられた`);
        }
        return { waiting: `読み分け ${classification}` };
      }
      const mealId = changes
        .filter(({ kind }) => kind === "meal")
        .map(({ record }) =>
          z.object({ id: z.string(), sentTextId: z.string().optional() }).parse(record),
        )
        .find((meal) => meal.sentTextId === sentTextId)?.id;
      if (mealId === undefined) {
        throw new Error("食事と読み分けられたのに、文章の食事が無い");
      }
      return inspectEstimation(session, changes, mealId);
    },
  });

const inspectEstimation = async (
  session: DeviceSession,
  changes: Change[],
  mealId: string,
): Promise<Inspection<{ dishIds: [string, ...string[]]; ingredientCount: number }>> => {
  const status = findEstimationStatus(changes, mealId) ?? "未取得";
  if (status === "estimated") {
    return { done: requireEstimatedDishIdsAndIngredientCount(changes, mealId) };
  }
  if (status === "failed") {
    throw new Error(
      `推定できたにならず、failed で終わった（${await describeLastEstimationAttempt(session, mealId)}）`,
    );
  }
  if (status !== "awaiting_photos" && status !== "estimating") {
    throw new Error(`推定できたにならず、${status} で終わった`);
  }
  return { waiting: status };
};

const describeLastEstimationAttempt = async (
  session: DeviceSession,
  mealId: string,
): Promise<string> => {
  const response = await session.call("GET", `/v1/e2e/meals/${mealId}/last-estimation-attempt`, {
    e2e: {},
  });
  if (response.status !== 200) {
    return `最後の試みを読めなかった（状態コード ${response.status}）`;
  }
  const { lastEndedAttempt } = z
    .object({
      lastEndedAttempt: z
        .object({ result: z.string(), errorType: z.string().nullable() })
        .nullable(),
    })
    .parse(await response.json());
  if (lastEndedAttempt === null) {
    return "終わった試みが無い";
  }
  const { result, errorType } = lastEndedAttempt;
  return [
    `最後の試み: ${errorType === null ? result : `${result}、${errorType}`}`,
    // ワークスペースの月の支出の上限に当たったときも 400 になり、サーバーは見分けない。見分けるには Sentry の課題の題を読む
    ...(result === "bad_request"
      ? ["400 は開発用のワークスペースの月の支出の上限でも起きる。Sentry の課題の題で見分ける"]
      : []),
  ].join("。");
};

const waitForChanges = async <T>(
  options: Flow,
  session: DeviceSession,
  wait: {
    goal: string;
    timeoutMs: number;
    inspect: (changes: Change[]) => Inspection<T> | Promise<Inspection<T>>;
  },
): Promise<T> => {
  const startedAt = Date.now();
  const changes: Change[] = [];
  let afterSequence = 0;
  let lastState = "未取得";
  while (Date.now() - startedAt < wait.timeoutMs) {
    const pulled = await session.pullChanges(afterSequence);
    changes.push(...pulled.changes);
    afterSequence = pulled.nextAfterSequence;
    if (pulled.hasMore) {
      continue;
    }
    const inspection = await wait.inspect(changes);
    if ("done" in inspection) {
      return inspection.done;
    }
    lastState = inspection.waiting;
    await new Promise((resolve) => setTimeout(resolve, options.pollIntervalMs));
  }
  throw new Error(
    `${wait.goal}にならないまま ${wait.timeoutMs} ミリ秒たった（最後の状態: ${lastState}）`,
  );
};

type Inspection<T> = { done: T } | { waiting: string };

const findEstimationStatus = (changes: Change[], mealId: string): string | undefined =>
  changes
    .filter(({ kind, recordId }) => kind === "meal_estimation_status" && recordId === mealId)
    .map(({ record }) => z.object({ status: z.string() }).parse(record).status)
    .at(-1);

const requireEstimatedDishIdsAndIngredientCount = (
  changes: Change[],
  mealId: string,
): { dishIds: [string, ...string[]]; ingredientCount: number } => {
  const dishIds = changes
    .filter(({ kind }) => kind === "dish")
    .map(({ record }) => z.object({ id: z.string(), mealId: z.string() }).parse(record))
    .filter((dish) => dish.mealId === mealId)
    .map(({ id }) => id);
  const ingredientCount = changes
    .filter(({ kind }) => kind === "ingredient")
    .map(({ record }) => z.object({ dishId: z.string() }).parse(record))
    .filter(({ dishId }) => dishIds.includes(dishId)).length;
  const [firstDishId, ...restDishIds] = dishIds;
  if (firstDishId === undefined || ingredientCount === 0) {
    throw new Error(
      `推定できたのに、料理か材料が無い（料理 ${dishIds.length}、材料 ${ingredientCount}）`,
    );
  }
  return { dishIds: [firstDishId, ...restDishIds], ingredientCount };
};

// サーバーが振った料理の ID をそのまま送り返して名前を直す（#362）
const renameEstimatedDish = async (session: DeviceSession, dishId: string): Promise<void> => {
  await session.pushAppliedWrites([
    { id: generateRecordId(), type: "update_dish", dishId, name: "直した料理" },
  ]);
};

const sendText = async (session: DeviceSession, body: string) => {
  const sentTextId = generateRecordId();
  await session.pushAppliedWrites([
    {
      id: generateRecordId(),
      type: "create_sent_text",
      sentText: { id: sentTextId, body, sentAt: Date.now(), timeZone: "Asia/Tokyo" },
    },
  ]);
  return sentTextId;
};

const watchReply = async (
  options: Flow,
  session: DeviceSession,
  sentTextId: string,
): Promise<StreamedReply> => {
  const signal = AbortSignal.timeout(options.replyTimeoutMs);
  const events = await (async () => {
    const response = await session.call("GET", `/v1/sent-texts/${sentTextId}/reply-stream`, {
      signal,
    });
    if (response.status !== 200) {
      throw new Error(`見守る要求をつなげなかった（状態コード ${response.status}）`);
    }
    return readServerSentEvents(await response.text());
  })().catch((error: unknown) => {
    if (signal.aborted) {
      throw new Error(
        `会話の文章の見守る要求が ${options.replyTimeoutMs} ミリ秒のうちに閉じなかった`,
        { cause: error },
      );
    }
    throw error;
  });
  const lastEvent = events.at(-1);
  if (lastEvent?.type !== "replied") {
    throw new Error(
      `会話の文章の見守る要求が、返事ありでなく ${lastEvent === undefined ? "出来事なし" : JSON.stringify(lastEvent)} で閉じた`,
    );
  }
  if (!events.some(({ type }) => type === "reply_started")) {
    throw new Error("見守る要求をつないだときには返事ができ終わっていて、本文が流れなかった");
  }
  const textDeltas = events.reduce<string[]>(
    (texts, event) =>
      event.type === "text_delta"
        ? [...texts, event.text]
        : event.type === "text_discarded"
          ? []
          : texts,
    [],
  );
  return {
    replyId: lastEvent.replyId,
    body: textDeltas.join(""),
    textDeltaCount: textDeltas.length,
  };
};

const readServerSentEvents = (text: string) =>
  text
    .split("\n\n")
    .flatMap((block) => block.split("\n").filter((line) => line.startsWith("data: ")))
    .map((line) => replyStreamEventSchema.parse(JSON.parse(line.slice("data: ".length))));

const requirePulledReply = async (
  session: DeviceSession,
  sentTextId: string,
  streamedReply: StreamedReply,
): Promise<void> => {
  const changes = await session.pullAllChanges();
  const replyStatus = findSentTextStatus(changes, sentTextId)?.replyStatus ?? "未取得";
  if (replyStatus !== "replied") {
    throw new Error(`見守る要求は返事ありで閉じたのに、取りに行くと応答の状態が ${replyStatus}`);
  }
  const utterance = changes
    .filter(({ kind }) => kind === "ai_utterance")
    .map(({ record }) =>
      z.object({ id: z.string(), body: z.string(), sentTextId: z.string() }).parse(record),
    )
    .find((record) => record.sentTextId === sentTextId);
  if (utterance === undefined) {
    throw new Error("見守る要求は返事ありで閉じたのに、取りに行くと返事が無い");
  }
  if (utterance.id !== streamedReply.replyId || utterance.body !== streamedReply.body) {
    throw new Error("取りに行った返事が、見守る要求で届いた返事と ID か本文で食い違う");
  }
};

const findSentTextStatus = (changes: Change[], sentTextId: string) =>
  changes
    .filter(({ kind, recordId }) => kind === "sent_text_status" && recordId === sentTextId)
    .map(({ record }) =>
      z.object({ classification: z.string(), replyStatus: z.string() }).parse(record),
    )
    .at(-1);

const describeError = (error: unknown): string =>
  error instanceof Error ? error.message : String(error);

type Flow = MainFlowOptions & { client: DeviceClient };

type MainFlowOptions = {
  baseUrl: string;
  signInSecret: string;
  photo: Uint8Array;
  send: (url: string, init: RequestInit) => Promise<Response>;
  estimationTimeoutMs: number;
  replyTimeoutMs: number;
  pollIntervalMs: number;
  log: (message: string) => void;
};

type StreamedReply = { replyId: string; body: string; textDeltaCount: number };
