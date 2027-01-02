import { createRoute, OpenAPIHono, z } from "@hono/zod-openapi";
import { R } from "@praha/byethrow";
import { captureException } from "@sentry/cloudflare";
import { recordIdSchema } from "../../domain/record-id";
import { getAccountDurableObject } from "../../durable-object/get-account-durable-object";
import { goalDirections } from "../../goal/domain/goal-direction";
import { authenticateAccount } from "../authenticate-account";
import { attachRequestedAt } from "./attach-requested-at";
import {
  customTargetWeightAssessmentSchema,
  toCustomTargetWeightAssessmentResponse,
} from "./custom-target-weight-assessment-schema";
import { deadlineOnSchema } from "./deadline-on-schema";
import { goalDecisionRequestSchema, toGoalDecisionRequest } from "./goal-decision-request-schema";
import { goalDecisionSchema, toGoalDecisionResponse } from "./goal-decision-schema";
import { GoalSetupRequestMalformedError } from "./goal-setup-request-malformed-error";
import { goalProposalsSchema, toGoalProposalsResponse } from "./goal-proposals-schema";
import {
  goalEaseOptionsSchema,
  goalEaseSituationSchema,
  goalRestEndingSchema,
  goalRestStartRequestSchema,
  goalRestStartSchema,
  toGoalChange,
  toGoalEaseOptionsResponse,
  toGoalRestStartResponse,
} from "./goal-ease-options-schema";
import { goalSetupPreviewSchema } from "./goal-setup-preview-schema";
import { goalSetupSituationSchema, toGoalSetupSituation } from "./goal-setup-situation-schema";
import { rejectUnreadableJsonBody } from "./reject-unreadable-json-body";
import { respondGoalSetupRejected } from "./respond-goal-setup-rejected";
import { weightChangeDirectionSchema } from "./weight-change-direction-schema";
import type { RequestLogVariables } from "../observe-request";

const rejectionSchema = z
  .object({
    code: z.string().openapi({
      description:
        "断った理由。malformed_request（形の誤り）・invalid_time_zone・body_data_out_of_range・deadline_out_of_range（開始の日から数えて 28〜182 日の外）・weight_record_missing（体重記録が1つも無い）・body_data_missing（逆算できず、身体データも無い）・rest_not_found（終える休みが無い）",
      example: "deadline_out_of_range",
    }),
  })
  .openapi("GoalSetupRejection");

const rejectionResponses = {
  400: {
    description: "要求の形が違う",
    content: { "application/json": { schema: rejectionSchema } },
  },
  401: { description: "セッションが無いか、切れている" },
  422: {
    description: "形は合っているが、値を受け付けない",
    content: { "application/json": { schema: rejectionSchema } },
  },
  429: { description: "回数の歯止めにかかった" },
} as const;

const goalProposalsPlanSchema = z
  .discriminatedUnion("direction", [
    z.object({ direction: z.literal("maintain") }).openapi("GoalMaintainPlan"),
    z
      .object({ direction: z.literal("lose"), deadlineOn: deadlineOnSchema })
      .openapi("GoalLosePlan"),
    z
      .object({ direction: z.literal("gain"), deadlineOn: deadlineOnSchema })
      .openapi("GoalGainPlan"),
  ])
  .openapi("GoalProposalsPlan", { description: "選んだ向きと、減量・増量の期限" });

export const goalSetupRoutes = new OpenAPIHono<{ Bindings: Env; Variables: RequestLogVariables }>({
  defaultHook: (result, c) => {
    if (result.success) {
      return undefined;
    }
    captureException(
      new GoalSetupRequestMalformedError({
        issues: result.error.issues.map(({ path, code }) => ({ path: path.join("."), code })),
      }),
    );
    return c.json({ code: "malformed_request" }, 400);
  },
})
  .openapi(
    createRoute({
      method: "post",
      path: "/v1/goal-setup/preview",
      operationId: "previewGoalSetup",
      summary: "目標の下見",
      description:
        "向きを選んだ直後に、逆算できるかと、減量の目標案を1つでも出せるかを答える。初めての目標では、先に体重記録を同期で送り切る。何も書かない",
      security: [{ session: [] }],
      middleware: [authenticateAccount, rejectUnreadableJsonBody, attachRequestedAt] as const,
      request: {
        body: {
          required: true,
          content: {
            "application/json": {
              schema: goalSetupSituationSchema.extend({
                direction: z.enum(goalDirections),
              }),
            },
          },
        },
      },
      responses: {
        200: {
          description: "下見の答え",
          content: {
            "application/json": {
              schema: goalSetupPreviewSchema,
            },
          },
        },
        ...rejectionResponses,
      },
    }),
    async (c) => {
      const { direction, ...situation } = c.req.valid("json");
      const { result: previewed, requestLog } = await getAccountDurableObject(
        c.env,
        c.var.accountId,
      ).previewGoalSetup({ ...toGoalSetupSituation(situation), direction }, c.var.requestedAt);
      c.set("requestLog", requestLog);
      if (R.isFailure(previewed)) {
        return respondGoalSetupRejected(c, previewed.error);
      }
      const { canBackCalculate, canOfferLoseProposals } = previewed.value;
      return c.json(
        {
          ...(canBackCalculate === undefined ? {} : { canBackCalculate }),
          ...(canOfferLoseProposals === undefined ? {} : { canOfferLoseProposals }),
        },
        200,
      );
    },
  )
  .openapi(
    createRoute({
      method: "post",
      path: "/v1/goal-setup/proposals",
      operationId: "proposeGoals",
      summary: "目標案",
      description:
        "減量・増量は、期限までの3つの枠と、自分で決める目標体重の受け付ける幅を答える。維持は、目標体重と1日の目安を答える。そのときの体重の傾向で計算し、何も書かない",
      security: [{ session: [] }],
      middleware: [authenticateAccount, rejectUnreadableJsonBody, attachRequestedAt] as const,
      request: {
        body: {
          required: true,
          content: {
            "application/json": {
              schema: goalSetupSituationSchema.extend({ plan: goalProposalsPlanSchema }),
            },
          },
        },
      },
      responses: {
        200: {
          description: "目標案",
          content: { "application/json": { schema: goalProposalsSchema } },
        },
        ...rejectionResponses,
      },
    }),
    async (c) => {
      const { plan, ...situation } = c.req.valid("json");
      const { result: proposed, requestLog } = await getAccountDurableObject(
        c.env,
        c.var.accountId,
      ).proposeGoals({ ...toGoalSetupSituation(situation), plan }, c.var.requestedAt);
      c.set("requestLog", requestLog);
      if (R.isFailure(proposed)) {
        return respondGoalSetupRejected(c, proposed.error);
      }
      return c.json(toGoalProposalsResponse(proposed.value), 200);
    },
  )
  .openapi(
    createRoute({
      method: "post",
      path: "/v1/goal-setup/custom-target-weight",
      operationId: "assessCustomTargetWeight",
      summary: "自分で決める目標体重",
      description:
        "受け付けるなら、その目標体重の1日の目安と大変さを答える。受け付けないなら、受け付けるいちばん近い目標体重と理由を答える。何も書かない",
      security: [{ session: [] }],
      middleware: [authenticateAccount, rejectUnreadableJsonBody, attachRequestedAt] as const,
      request: {
        body: {
          required: true,
          content: {
            "application/json": {
              schema: goalSetupSituationSchema.extend({
                direction: weightChangeDirectionSchema,
                deadlineOn: deadlineOnSchema,
                targetWeightKg: z.number().positive().openapi({
                  description: "0.1 kg 単位に丸めて確かめる",
                }),
              }),
            },
          },
        },
      },
      responses: {
        200: {
          description: "受け付けるかと、受け付けるときの1日の目安",
          content: {
            "application/json": {
              schema: customTargetWeightAssessmentSchema,
            },
          },
        },
        ...rejectionResponses,
      },
    }),
    async (c) => {
      const { direction, deadlineOn, targetWeightKg, ...situation } = c.req.valid("json");
      const { result: assessed, requestLog } = await getAccountDurableObject(
        c.env,
        c.var.accountId,
      ).assessCustomTargetWeight(
        { ...toGoalSetupSituation(situation), direction, deadlineOn, targetWeightKg },
        c.var.requestedAt,
      );
      c.set("requestLog", requestLog);
      if (R.isFailure(assessed)) {
        return respondGoalSetupRejected(c, assessed.error);
      }
      return c.json(toCustomTargetWeightAssessmentResponse(assessed.value), 200);
    },
  )
  .openapi(
    createRoute({
      method: "post",
      path: "/v1/goal-setup/decisions",
      operationId: "decideGoal",
      summary: "目標を決める",
      description:
        "そのときの体重の傾向と開始の日で計算し直し、端末が見せていた値と同じなら決めて、目標・1日の目安・（初めての目標なら）推定消費カロリーの記録を返す。同じ記録は同期でも届く。開始の日か見せていた値が違えば、決めずに新しい目標案を返す（開始の日がずれて期限が受け付ける幅の外に出たら、受け付けるいちばん近い日を期限にする）。自分で決めた目標体重を受け付けないときは、決めずにいちばん近い目標体重を返す。同じ要求の ID の再送は、書かずに初めての応答と同じ形で返す",
      security: [{ session: [] }],
      middleware: [authenticateAccount, rejectUnreadableJsonBody, attachRequestedAt] as const,
      request: {
        body: {
          required: true,
          content: { "application/json": { schema: goalDecisionRequestSchema } },
        },
      },
      responses: {
        200: {
          description: "決めた記録か、決めなかった理由",
          content: { "application/json": { schema: goalDecisionSchema } },
        },
        ...rejectionResponses,
      },
    }),
    async (c) => {
      const { result: decided, requestLog } = await getAccountDurableObject(
        c.env,
        c.var.accountId,
      ).decideGoal(toGoalDecisionRequest(c.req.valid("json")), c.var.requestedAt);
      c.set("requestLog", requestLog);
      if (R.isFailure(decided)) {
        return respondGoalSetupRejected(c, decided.error);
      }
      return c.json(toGoalDecisionResponse(decided.value), 200);
    },
  )
  .openapi(
    createRoute({
      method: "post",
      path: "/v1/goal-setup/ease-options",
      operationId: "offerGoalEase",
      summary: "きついときに選べるもの",
      description:
        "今の減量・増量の目標で、今日から休めるか、ペースをゆるめられるかと、それぞれの1日の目安と期限を答える。選べるものが無いこともある。何も書かない",
      security: [{ session: [] }],
      middleware: [authenticateAccount, rejectUnreadableJsonBody, attachRequestedAt] as const,
      request: {
        body: {
          required: true,
          content: { "application/json": { schema: goalEaseSituationSchema } },
        },
      },
      responses: {
        200: {
          description: "選べるもの",
          content: { "application/json": { schema: goalEaseOptionsSchema } },
        },
        ...rejectionResponses,
      },
    }),
    async (c) => {
      const { result: offered, requestLog } = await getAccountDurableObject(
        c.env,
        c.var.accountId,
      ).offerGoalEase(c.req.valid("json"), c.var.requestedAt);
      c.set("requestLog", requestLog);
      if (R.isFailure(offered)) {
        return respondGoalSetupRejected(c, offered.error);
      }
      return c.json(toGoalEaseOptionsResponse(offered.value), 200);
    },
  )
  .openapi(
    createRoute({
      method: "post",
      path: "/v1/goal-setup/rests",
      operationId: "startGoalRest",
      summary: "目標を休む",
      description:
        "今日から7日か14日、1日の目安を体重を保つ量にし、期限を同じ日数だけ延ばす。見せていた値が計算し直した値と違うか、もう休めないときは、始めずに選べるものを返す。同じ要求の ID の再送は、書かずに今の目標の記録を返す",
      security: [{ session: [] }],
      middleware: [authenticateAccount, rejectUnreadableJsonBody, attachRequestedAt] as const,
      request: {
        body: {
          required: true,
          content: { "application/json": { schema: goalRestStartRequestSchema } },
        },
      },
      responses: {
        200: {
          description: "休みを足した目標か、選べるもの",
          content: { "application/json": { schema: goalRestStartSchema } },
        },
        ...rejectionResponses,
      },
    }),
    async (c) => {
      const { result: started, requestLog } = await getAccountDurableObject(
        c.env,
        c.var.accountId,
      ).startGoalRest(c.req.valid("json"), c.var.requestedAt);
      c.set("requestLog", requestLog);
      if (R.isFailure(started)) {
        return respondGoalSetupRejected(c, started.error);
      }
      return c.json(toGoalRestStartResponse(started.value), 200);
    },
  )
  .openapi(
    createRoute({
      method: "post",
      path: "/v1/goal-setup/rest-endings",
      operationId: "endGoalRest",
      summary: "休みを終える",
      description:
        "今日から休む前の1日の目安に戻し、期限を実際に休んだ日数だけの延びにする。もう終わった休みなら、書かずに今の目標の記録を返す",
      security: [{ session: [] }],
      middleware: [authenticateAccount, rejectUnreadableJsonBody, attachRequestedAt] as const,
      request: {
        body: {
          required: true,
          content: {
            "application/json": {
              schema: goalEaseSituationSchema.extend({
                restId: recordIdSchema.meta({ description: "目標の記録の rests の id" }),
              }),
            },
          },
        },
      },
      responses: {
        200: {
          description: "休みを終えた目標",
          content: { "application/json": { schema: goalRestEndingSchema } },
        },
        ...rejectionResponses,
      },
    }),
    async (c) => {
      const { result: ended, requestLog } = await getAccountDurableObject(
        c.env,
        c.var.accountId,
      ).endGoalRest(c.req.valid("json"), c.var.requestedAt);
      c.set("requestLog", requestLog);
      if (R.isFailure(ended)) {
        return respondGoalSetupRejected(c, ended.error);
      }
      return c.json({ changes: [toGoalChange(ended.value)] }, 200);
    },
  );
