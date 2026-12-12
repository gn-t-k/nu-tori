import { z } from "@hono/zod-openapi";
import type { HttpRecordKind } from "../../http/sync-routes/http-record-kind";
import type { UsualDishes } from "../domain/usual-dishes";
import { usualDishesRecordId } from "../domain/usual-dishes-record-id";

const usualDishesRecordSchema = z
  .object({
    dishIds: z.array(z.string()).openapi({
      description:
        "写す元の料理の ID。回数の多い順（同じ回数なら新しい順）に、100 件まで並ぶ。名前・量・kcal は持たないので、キャッシュの料理と材料から出す",
    }),
  })
  .openapi({
    description: `kind が usual_dishes の変更の record。recordId は ${usualDishesRecordId}（UUID の nil）の1つだけ。候補が1つも無くなると、kind が usual_dishes_absence で record が空の変更が届く`,
  });

export const usualDishesHttpKind: HttpRecordKind<
  UsualDishes,
  never,
  typeof usualDishesRecordSchema
> = {
  writes: undefined,
  recordSchema: usualDishesRecordSchema,
  toRecord: (value) => ({ dishIds: [...value.dishIds] }),
};
