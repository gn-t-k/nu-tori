import { createRoute, OpenAPIHono, z } from "@hono/zod-openapi";
import { R } from "@praha/byethrow";
import { getAccountDurableObject } from "../../durable-object/get-account-durable-object";
import { authenticateAccount } from "../authenticate-account";
import { httpRecordKinds } from "./http-record-kinds";
import { recordKindNameSchema } from "./record-kind-name-schema";
import { toRecordComponentName } from "./to-record-component-name";
import { createSyncClientStateSchema } from "./create-sync-client-state-schema";
import { syncWriteCurrentSchema } from "./sync-write-current-schema";
import { syncWriteSchema } from "./sync-write-schema";
import { toSyncChangeResponse } from "./to-sync-change-response";
import { toSyncClientState } from "./to-sync-client-state";
import { toSyncWriteCurrent } from "./to-sync-write-current";
import { toSyncWrite } from "./to-sync-write";
import type { RequestLogVariables } from "../observe-request";

const maximumWritesPerRequest = 500;
// coerce は入力の型が不明になり、OpenAPI の文書ではクエリが省略できることになってしまうので、必須と書く
const queryCount = z.coerce
  .number()
  .int()
  .nonnegative()
  .openapi({ param: { required: true } });

const clientStateSchema = createSyncClientStateSchema(queryCount);

const syncChangeSchema = z
  .object({
    sequence: z.number().int(),
    kind: z.string().openapi({
      description:
        "知らない種類は読み飛ばす。種類が増えても古い版のアプリの同期が止まらないよう、文字列で持つ",
      example: "weight_record",
    }),
    recordId: z.string(),
    record: z.record(z.string(), z.unknown()),
  })
  .openapi("SyncChange");

const routes = new OpenAPIHono<{ Bindings: Env; Variables: RequestLogVariables }>()
  .openapi(
    createRoute({
      method: "post",
      path: "/v1/sync/writes",
      operationId: "pushSyncWrites",
      summary: "端末の送り待ちをまとめて送る",
      security: [{ session: [] }],
      middleware: [authenticateAccount] as const,
      request: {
        body: {
          required: true,
          content: {
            "application/json": {
              schema: z.object({
                clientState: createSyncClientStateSchema(z.number().int().nonnegative()),
                writes: z.array(syncWriteSchema).max(maximumWritesPerRequest),
                isFinalBatch: z.boolean(),
              }),
            },
          },
        },
      },
      responses: {
        200: {
          description: "書き込みごとの結果。要求の書き込みと同じ順",
          content: {
            "application/json": {
              schema: z.object({
                results: z.array(
                  z
                    .object({
                      writeId: z.string(),
                      result: z.string().openapi({
                        description:
                          "値が増えても古い版のアプリが読めるよう文字列で持つ。知らない値は端末が知らない結果として扱う",
                        example: "applied",
                      }),
                      rejectionReason: z.string().optional().openapi({
                        description:
                          "result が rejected のときだけ付く。値が増えても読めるよう文字列で持つ。ingredients_replaced は、推定し直しで料理の材料が置き換わっていた（料理の量の書き込みが前の材料を載せていた、前の材料の量を直そうとした）、または材料を入れ替える書き込みが今の材料と違う組を載せていたこと。last_ingredient は、料理に1つだけ残った材料を消そうとしたこと。awaiting_estimation は、推定を待っている食事（写真を待っている・推定中・翌日に推定）に料理を足そうとした、その料理と材料を直そうとした、または推定し直しを待っている料理（推定中・翌日に推定）とその材料を直そうとした（材料を足す・入れ替える・消すを含む）こと。source_changed は、いつもの料理の写す元の料理が消えていた、推定を待っていた、または今の材料の組が写そうとした組と違っていたこと。retried_too_often は、食事の推定を短い時間に何度もやり直そうとしたこと",
                        example: "ingredients_replaced",
                      }),
                      current: syncWriteCurrentSchema.optional().openapi({
                        description:
                          "result が rejected のときだけ付く。その記録のサーバーの今の値で、要求の書き込みを全部当て終えた時点のもの。同じ書き込みの ID が再び届いたときも、最初の結果に、当て終えた時点の値を添える",
                      }),
                    })
                    .openapi("SyncWriteResult"),
                ),
              }),
            },
          },
        },
        400: { description: "要求の形が違うか、書き込みが 500 件を超えている。何も当てていない" },
        401: { description: "セッションが無いか、切れている" },
        429: {
          description:
            "要求の回数か、直近 24 時間の書き込みの数の歯止めにかかった。何も当てていない。同じ書き込みを、あとで送り直せる",
        },
      },
    }),
    async (c) => {
      const { clientState, writes, isFinalBatch } = c.req.valid("json");
      const { result: pushed, requestLog } = await getAccountDurableObject(
        c.env,
        c.var.accountId,
      ).pushSyncWrites({
        source: { type: "device", clientState: toSyncClientState(clientState) },
        writes: writes.map(toSyncWrite),
        isFinalBatch,
      });
      c.set("requestLog", requestLog);
      if (R.isFailure(pushed)) {
        return c.body(null, 429);
      }
      return c.json(
        {
          results: pushed.value.map(({ writeId, outcome, rejectedRecord }) => ({
            writeId,
            result: outcome.result,
            rejectionReason: outcome.result === "rejected" ? outcome.reason : undefined,
            current: rejectedRecord === undefined ? undefined : toSyncWriteCurrent(rejectedRecord),
          })),
        },
        200,
      );
    },
  )
  .openapi(
    createRoute({
      method: "get",
      path: "/v1/sync/changes",
      operationId: "pullSyncChanges",
      summary: "前回の続きからの変更を取りに行く",
      security: [{ session: [] }],
      middleware: [authenticateAccount] as const,
      request: {
        query: clientStateSchema.extend({
          afterSequence: queryCount,
        }),
      },
      responses: {
        200: {
          description: "変更を、記録ごとにまとめて古い順に最大 500 件",
          content: {
            "application/json": {
              schema: z.object({
                changes: z.array(syncChangeSchema),
                hasMore: z.boolean(),
                nextAfterSequence: z.number().int(),
                startedOn: z.string().nullable().openapi({
                  description:
                    "YYYY-MM-DD。まだ決まっていないとき null。記録の通し番号によらず毎回載る",
                }),
              }),
            },
          },
        },
        400: { description: "要求の形が違う" },
        401: { description: "セッションが無いか、切れている" },
        429: { description: "回数の歯止めにかかった" },
      },
    }),
    async (c) => {
      const { afterSequence, ...clientState } = c.req.valid("query");
      const { result: pulled, requestLog } = await getAccountDurableObject(
        c.env,
        c.var.accountId,
      ).pullSyncChanges({
        clientState: toSyncClientState(clientState),
        afterSequence,
      });
      c.set("requestLog", requestLog);
      return c.json(
        {
          changes: pulled.changes.map(toSyncChangeResponse),
          hasMore: pulled.hasMore,
          nextAfterSequence: pulled.nextAfterSequence,
          startedOn: pulled.startedOn ?? null,
        },
        200,
      );
    },
  )
  .openapi(
    createRoute({
      method: "get",
      path: "/v1/sync/history",
      operationId: "pullSyncHistory",
      summary: "選んだ種類の記録を、最後に変わったのが新しい順に取りに行く",
      security: [{ session: [] }],
      middleware: [authenticateAccount] as const,
      request: {
        query: z.object({
          kinds: z
            .preprocess(
              (value) => (typeof value === "string" ? [value] : value),
              z.array(z.string()).nonempty(),
            )
            .openapi({
              type: "array",
              minItems: 1,
              items: { type: "string" },
              param: { required: true },
              description: "取りに行く記録の種類。サーバーの知らない種類は読み飛ばす",
              example: ["meal", "dish"],
            }),
          beforeSequence: queryCount.optional().openapi({
            param: { required: false },
            description: "前の応答の nextBeforeSequence。最初は付けない",
          }),
          timeZone: clientStateSchema.shape.timeZone,
        }),
      },
      responses: {
        200: {
          description:
            "変更を、記録ごとにまとめて新しい順に最大 500 件。取りに行くあいだに変わった記録は載らないので、/v1/sync/changes の続きで受け取る",
          content: {
            "application/json": {
              schema: z.object({
                changes: z.array(syncChangeSchema),
                nextBeforeSequence: z
                  .number()
                  .int()
                  .nullable()
                  .openapi({ description: "続きが無いとき null" }),
                newestSequence: z.number().int().openapi({
                  description:
                    "答えた時点でいちばん新しい通し番号。最初の応答のこの番号を /v1/sync/changes の afterSequence に使うと、取りに行くあいだの変更が漏れなく届く",
                }),
                completeFrom: z.string().nullable().openapi({
                  description:
                    "YYYY-MM-DD。続きを取りに行かなくても、選んだ種類の記録がこの日以降は欠けずにそろっている。続きが無いときと、まだ分からないときは null",
                }),
                startedOn: z.string().nullable().openapi({
                  description:
                    "YYYY-MM-DD。まだ決まっていないとき null。記録の通し番号によらず毎回載る",
                }),
              }),
            },
          },
        },
        400: { description: "要求の形が違う" },
        401: { description: "セッションが無いか、切れている" },
        429: { description: "回数の歯止めにかかった" },
      },
    }),
    async (c) => {
      const { kinds, beforeSequence, timeZone } = c.req.valid("query");
      const pulled = await getAccountDurableObject(c.env, c.var.accountId).pullSyncHistory({
        kinds,
        beforeSequence,
        timeZone,
      });
      return c.json(
        {
          changes: pulled.changes.map(toSyncChangeResponse),
          nextBeforeSequence: pulled.nextBeforeSequence ?? null,
          newestSequence: pulled.newestSequence,
          completeFrom: pulled.completeFrom ?? null,
          startedOn: pulled.startedOn ?? null,
        },
        200,
      );
    },
  );

routes.openAPIRegistry.register("RecordKindName", recordKindNameSchema);
for (const [name, kind] of Object.entries(httpRecordKinds)) {
  routes.openAPIRegistry.register(toRecordComponentName(name), kind.recordSchema);
}

export const syncRoutes = routes;
