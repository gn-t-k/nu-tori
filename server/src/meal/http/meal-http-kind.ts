import { z } from "@hono/zod-openapi";
import { match } from "ts-pattern";
import { recordIdSchema } from "../../domain/record-id";
import type { SyncWrite } from "../../domain/sync-write";
import type { HttpRecordKind } from "../../http/sync-routes/http-record-kind";
import { writeIdSchema } from "../../http/sync-routes/write-id-schema";
import type { Meal } from "../domain/meal";
import { timestampSchema } from "../../http/sync-routes/timestamp-schema";

const mealRecordSchema = z
  .object({
    id: z.string(),
    eatenAt: z.number().int().openapi({ description: "UNIX 時刻のミリ秒（UTC）" }),
    eatenAtUtcOffsetSeconds: z.number().int(),
    sentAt: z.number().int().openapi({ description: "UNIX 時刻のミリ秒（UTC）" }),
    sentTimeZone: z.string().openapi({ example: "Asia/Tokyo" }),
    entryMethod: z.string().openapi({
      description:
        "入口。撮った（captured）、選んだ（picked）、書いて送った（written）、いつもの料理を選んだ（usual_dish）",
      example: "captured",
    }),
    photos: z.array(z.object({ id: z.string() })).openapi({ description: "写真の並び順" }),
    sentTextId: z.string().optional().openapi({
      description: "つながる送った文章の ID。文章の食事と、写真に文を添えた食事にある",
    }),
  })
  .openapi({
    description:
      "kind が meal の変更の record。消えたら kind が meal_deletion で record が空の変更が届く",
  });

const createMealWriteSchema = z
  .object({
    id: writeIdSchema,
    type: z.literal("create_meal"),
    meal: z.object({
      id: recordIdSchema,
      eatenAt: timestampSchema,
      eatenAtUtcOffsetSeconds: z
        .number()
        .int()
        .openapi({ description: "撮った時刻の UTC との時差の秒", example: 32_400 }),
      sentAt: timestampSchema,
      sentTimeZone: z.string().openapi({ example: "Asia/Tokyo" }),
      entryMethod: z.string().openapi({
        description: "入口。撮った（captured）か、撮っておいた写真を選んだ（picked）か",
        example: "captured",
      }),
      photos: z
        .array(z.object({ id: recordIdSchema }))
        .openapi({ description: "並びが写真の並び順" }),
    }),
    sentText: z
      .object({
        id: recordIdSchema,
        body: z.string().openapi({ example: "ご飯は半分残した" }),
      })
      .optional()
      .openapi({
        description:
          "写真に添えた文。食事と読み分け済みの送った文章として作り、料理と量の推定に使う。一度に送った写真が分かれた食事には、どれにも同じ id と body で添え、1つの文章に全部の食事がつながる。送った時刻とタイムゾーンは食事と同じ。body の受け付ける値は create_sent_text と同じ。同じ id の文章の中身が違うか、会話や文章の食事として送ったものなら、sent_text_already_used で受け付けない",
      }),
    showsPhotoConversations: z.boolean().optional().openapi({
      description:
        "true なら、写真が届いたあとに、写真と添えた文を食事か会話かに読み分ける。会話なら、食事を消し、写真を sent_text に付けて返事をする。写真の付いた会話を見せられる版のアプリが付ける",
    }),
  })
  .openapi("CreateMealWrite");

const createUsualDishMealWriteSchema = z
  .object({
    id: writeIdSchema,
    type: z.literal("create_usual_dish_meal"),
    meal: z.object({
      id: recordIdSchema,
      eatenAt: timestampSchema,
      eatenAtUtcOffsetSeconds: z
        .number()
        .int()
        .openapi({ description: "記録した時刻の UTC との時差の秒", example: 32_400 }),
      sentAt: timestampSchema,
      sentTimeZone: z.string().openapi({ example: "Asia/Tokyo" }),
    }),
    dishes: z
      .array(
        z.object({
          dishId: recordIdSchema.meta({ description: "写しの料理の ID。端末が振る UUID v4" }),
          sourceDishId: recordIdSchema.meta({ description: "写す元の料理の ID" }),
          ingredients: z
            .array(
              z.object({
                ingredientId: recordIdSchema.meta({
                  description: "写しの材料の ID。端末が振る UUID v4",
                }),
                sourceIngredientId: recordIdSchema.meta({ description: "写す元の材料の ID" }),
              }),
            )
            .openapi({ description: "端末のキャッシュにある、元の料理の今の材料のすべて" }),
        }),
      )
      .openapi({
        description:
          "シートで選んだ順。写す中身はサーバーが元の今の値から写す。元が無い・推定を待っている・今の材料の組が違うときは source_changed で受け付けず、写しの食事・料理・材料の削除を届け直す",
      }),
  })
  .openapi("CreateUsualDishMealWrite");

const deleteMealWriteSchema = z
  .object({
    id: writeIdSchema,
    type: z.literal("delete_meal"),
    mealId: recordIdSchema,
  })
  .openapi("DeleteMealWrite");

// サーバーでは時刻を確かめない（#332 の「受け付ける値」）
const updateMealWriteSchema = z
  .object({
    id: writeIdSchema,
    type: z.literal("update_meal"),
    mealId: recordIdSchema,
    eatenAt: timestampSchema,
  })
  .openapi("UpdateMealWrite");

const retryMealEstimationWriteSchema = z
  .object({
    id: writeIdSchema,
    type: z.literal("retry_meal_estimation"),
    mealId: recordIdSchema.meta({
      description:
        "推定をやり直す食事の ID。もう推定できなかった状態でない食事と、料理のある食事は、推定をやり直さず、今の meal_estimation_status を届け直す",
    }),
  })
  .openapi("RetryMealEstimationWrite");

const mealWriteSchemas = [
  createMealWriteSchema,
  createUsualDishMealWriteSchema,
  deleteMealWriteSchema,
  updateMealWriteSchema,
  retryMealEstimationWriteSchema,
] as const;

export const mealHttpKind: HttpRecordKind<
  Meal,
  (typeof mealWriteSchemas)[number],
  typeof mealRecordSchema
> = {
  writes: {
    schemas: mealWriteSchemas,
    toWrite: (write) =>
      match(write)
        .with(
          { type: "create_meal" },
          ({ id, meal, sentText, showsPhotoConversations }): SyncWrite => ({
            id,
            type: "create_meal",
            meal: {
              id: meal.id,
              eatenAt: new Date(meal.eatenAt),
              eatenAtUtcOffsetSeconds: meal.eatenAtUtcOffsetSeconds,
              sentAt: new Date(meal.sentAt),
              sentTimeZone: meal.sentTimeZone,
              entryMethod: meal.entryMethod,
              photoIds: meal.photos.map((photo) => photo.id),
            },
            sentText,
            showsPhotoConversations: showsPhotoConversations ?? false,
          }),
        )
        .with({ type: "create_usual_dish_meal" }, ({ id, meal, dishes }): SyncWrite => ({
          id,
          type: "create_usual_dish_meal",
          meal: {
            id: meal.id,
            eatenAt: new Date(meal.eatenAt),
            eatenAtUtcOffsetSeconds: meal.eatenAtUtcOffsetSeconds,
            sentAt: new Date(meal.sentAt),
            sentTimeZone: meal.sentTimeZone,
          },
          dishes,
        }))
        .with({ type: "delete_meal" }, ({ id, mealId }): SyncWrite => ({
          id,
          type: "delete_meal",
          mealId,
        }))
        .with({ type: "update_meal" }, ({ id, mealId, eatenAt }): SyncWrite => ({
          id,
          type: "update_meal",
          mealId,
          eatenAt: new Date(eatenAt),
        }))
        .with({ type: "retry_meal_estimation" }, ({ id, mealId }): SyncWrite => ({
          id,
          type: "retry_meal_estimation",
          mealId,
        }))
        .exhaustive(),
  },
  recordSchema: mealRecordSchema,
  toRecord: (value) => ({
    id: value.id,
    eatenAt: value.eatenAt.getTime(),
    eatenAtUtcOffsetSeconds: value.eatenAtUtcOffsetSeconds,
    sentAt: value.sentAt.getTime(),
    sentTimeZone: value.sentTimeZone,
    // 古い版のアプリは知らない入口の食事を読めない。いつもの料理と同じく、写真も文章も無い推定済みの食事として読ませる
    entryMethod: value.entryMethod === "plugin" ? "usual_dish" : value.entryMethod,
    photos: value.photoIds.map((id) => ({ id })),
    ...(value.sentTextId === undefined ? {} : { sentTextId: value.sentTextId }),
  }),
};
