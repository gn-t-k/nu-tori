import { z } from "@hono/zod-openapi";
import { match } from "ts-pattern";
import { recordIdSchema } from "../../domain/record-id";
import type { SyncWrite } from "../../domain/sync-write";
import type { HttpRecordKind } from "../../http/sync-routes/http-record-kind";
import { writeIdSchema } from "../../http/sync-routes/write-id-schema";
import type { Ingredient, IngredientNutrientSource, ShopPublication } from "../domain/ingredient";
import { shopPublishedBasisGrams } from "../domain/shop-published-basis-grams";

const ingredientRecordSchema = z
  .object({
    id: z.string(),
    dishId: z.string(),
    name: z.string(),
    quantity: z.number().openapi({
      description:
        "今の量。直した量か、料理の量に比例させた量のうち受け取った順でいちばんあとのもの。無ければ推定した量",
    }),
    quantitySource: z.enum(["estimated", "corrected"]).openapi({
      description:
        "量の出どころ。推定したまま（estimated）か、材料の量を直した（corrected）か。料理の量に比例させた量は estimated のまま",
    }),
    unit: z.string(),
    edibleGramsPerUnit: z.number(),
    positionInDish: z.number().int(),
    nutrientSource: z.discriminatedUnion("type", [
      z.object({ type: z.literal("nutrition_label"), labelBasisGrams: z.number() }),
      z.object({ type: z.literal("food_composition"), foodNumber: z.string() }),
      z.object({ type: z.literal("estimated") }),
    ]),
    addedByUser: z.boolean().optional().openapi({
      description:
        "使う人が足した材料なら true。推定かいつもの料理の写しで作った材料は省く。料理の名前を直したときの推定し直しで、足した材料は代わらない",
    }),
    nutrientsEntered: z.boolean().optional().openapi({
      description:
        "栄養を使う人が自分で入れた材料なら true。ほかは省く。true のとき nutrientSource は nutrition_label で届く（前の版のアプリが、知らない種類の材料を合計から落とさないため）",
    }),
    publishedBy: z
      .object({
        shop: z.string().openapi({ description: "店の正式な名前" }),
        item: z.string(),
        section: z.string().optional(),
        size: z.string().optional(),
        url: z.string().openapi({ description: "値の載った表の URL（https）" }),
        checkedAt: z.number().int().openapi({
          description: "表の値を最後に確かめた時刻。UNIX 時刻のミリ秒（UTC）",
        }),
        valuesChangedAt: z.number().int().openapi({
          description: "値が今のものに変わったと気づいた時刻。UNIX 時刻のミリ秒（UTC）",
        }),
      })
      .optional()
      .openapi({
        description:
          "栄養が、店の公表した値の材料なら、その出どころ。記録したときの写しで、あとで変わらない。ほかは省く。あるとき nutrientSource は nutrition_label で届く（前の版のアプリが、知らない種類の材料を合計から落とさないため）",
      }),
    nutrients: z.record(z.string(), z.number()).openapi({
      description: "項目の名前は shared/nutrients.json。不明の項目はキーを持たない",
    }),
  })
  .openapi({
    description:
      "kind が ingredient の変更の record。消えたら kind が ingredient_deletion で record が空の変更が届く",
  });

const updateIngredientWriteSchema = z
  .object({
    id: writeIdSchema,
    type: z.literal("update_ingredient"),
    ingredientId: recordIdSchema,
    quantity: z.number().openapi({ description: "直した量。単位は材料の単位のまま" }),
  })
  .openapi("UpdateIngredientWrite");

const deleteIngredientWriteSchema = z
  .object({
    id: writeIdSchema,
    type: z.literal("delete_ingredient"),
    ingredientId: recordIdSchema,
  })
  .openapi("DeleteIngredientWrite");

const enterIngredientWriteSchema = z
  .object({
    id: writeIdSchema,
    type: z.literal("enter_ingredient"),
    ingredientId: recordIdSchema.meta({ description: "端末が振る UUID v4" }),
    dishId: recordIdSchema,
    name: z.string().openapi({
      description: "長さは shared/accepted-ranges.json の ingredientNameTrimmedLength",
    }),
    quantity: z.number(),
    unit: z.string().openapi({
      description: "長さは shared/accepted-ranges.json の ingredientUnitTrimmedLength",
    }),
    nutrients: z.record(z.string(), z.number()).openapi({
      description:
        "その量（quantity と unit）に入っている値。項目の名前は shared/nutrients.json で、1つは要る。不明の項目はキーを持たない",
    }),
    positionInDish: z.number().int().openapi({
      description:
        "端末のキャッシュの、その料理の材料の最後の次の値。一意にせず、同じなら ID の順で並べる",
    }),
    replacedIngredientIds: z.array(recordIdSchema).openapi({
      description:
        "空なら材料を足す。料理の今の材料ぜんぶの ID を載せると、それらを消してこの材料に入れ替える。今の材料と違う組なら ingredients_replaced で断る",
    }),
  })
  .openapi("EnterIngredientWrite", {
    description: "栄養を自分で入れた材料を作る。推定しない",
  });

const ingredientWriteSchemas = [
  updateIngredientWriteSchema,
  deleteIngredientWriteSchema,
  enterIngredientWriteSchema,
] as const;

export const ingredientHttpKind: HttpRecordKind<
  Ingredient,
  (typeof ingredientWriteSchemas)[number],
  typeof ingredientRecordSchema
> = {
  writes: {
    schemas: ingredientWriteSchemas,
    toWrite: (write) =>
      match(write)
        .with({ type: "update_ingredient" }, ({ id, ingredientId, quantity }): SyncWrite => ({
          id,
          type: "update_ingredient",
          ingredientId,
          quantity,
        }))
        .with({ type: "delete_ingredient" }, ({ id, ingredientId }): SyncWrite => ({
          id,
          type: "delete_ingredient",
          ingredientId,
        }))
        .with(
          { type: "enter_ingredient" },
          ({
            id,
            ingredientId,
            dishId,
            name,
            quantity,
            unit,
            nutrients,
            positionInDish,
            replacedIngredientIds,
          }): SyncWrite => ({
            id,
            type: "enter_ingredient",
            ingredientId,
            dishId,
            name,
            quantity,
            unit,
            nutrients,
            positionInDish,
            replacedIngredientIds,
          }),
        )
        .exhaustive(),
  },
  recordSchema: ingredientRecordSchema,
  toRecord: (value) => ({
    id: value.id,
    dishId: value.dishId,
    name: value.name,
    quantity: value.quantity,
    quantitySource: value.quantitySource,
    unit: value.unit,
    edibleGramsPerUnit: value.edibleGramsPerUnit,
    positionInDish: value.positionInDish,
    nutrientSource: toNutrientSourceRecord(value.nutrientSource),
    ...(value.addedByUser ? { addedByUser: true } : {}),
    ...(value.nutrientSource.type === "entered" ? { nutrientsEntered: true } : {}),
    ...(value.nutrientSource.type === "shop_published"
      ? { publishedBy: toPublishedBy(value.nutrientSource.publication) }
      : {}),
    nutrients: value.nutrients,
  }),
};

type IngredientRecord = z.output<typeof ingredientRecordSchema>;

const toNutrientSourceRecord = (
  source: IngredientNutrientSource,
): IngredientRecord["nutrientSource"] =>
  match(source)
    .returnType<IngredientRecord["nutrientSource"]>()
    .with({ type: "entered" }, ({ basisGrams }) => ({
      type: "nutrition_label",
      labelBasisGrams: basisGrams,
    }))
    .with({ type: "shop_published" }, () => ({
      type: "nutrition_label",
      labelBasisGrams: shopPublishedBasisGrams,
    }))
    .with(
      { type: "nutrition_label" },
      { type: "food_composition" },
      { type: "estimated" },
      (sent) => sent,
    )
    .exhaustive();

const toPublishedBy = ({
  shop,
  item,
  section,
  size,
  url,
  checkedAt,
  valuesChangedAt,
}: ShopPublication): NonNullable<IngredientRecord["publishedBy"]> => ({
  shop,
  item,
  ...(section === undefined ? {} : { section }),
  ...(size === undefined ? {} : { size }),
  url,
  checkedAt: checkedAt.getTime(),
  valuesChangedAt: valuesChangedAt.getTime(),
});
