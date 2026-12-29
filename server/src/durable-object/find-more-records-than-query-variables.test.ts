import { env, runInDurableObject } from "cloudflare:test";
import { drizzle } from "drizzle-orm/durable-sqlite";
import { beforeEach, describe, expect, test } from "vitest";
import { generateRecordId, type RecordId } from "../domain/record-id";
import type { RecordKindStores } from "../domain/record-kind-stores";
import { createRecordKindStores } from "./create-record-kind-stores";
import { durableObjectTables } from "./durable-object-tables";
import { durableObjectFactory } from "./testing/durable-object-factory";
import { regularSubscriptionAccount } from "./testing/regular-subscription-account";

const moreThanQueryVariables = 101;

describe("1つのクエリに渡せる変数より多い料理と材料をまとめて読むとき", () => {
  let dishIds: RecordId[];
  let ingredientIds: RecordId[];
  let readFromStores: <T>(read: (stores: RecordKindStores) => T) => Promise<T>;

  beforeEach(() => {
    const mealId = generateRecordId();
    dishIds = Array.from({ length: moreThanQueryVariables }, () => generateRecordId());
    ingredientIds = dishIds.map(() => generateRecordId());
    readFromStores = (read) =>
      runInDurableObject(env.ACCOUNT.get(env.ACCOUNT.newUniqueId()), async (_, state) => {
        const factory = durableObjectFactory(
          drizzle(state.storage, { schema: durableObjectTables }),
        );
        await factory.meals.create({ id: mealId });
        const stores = createRecordKindStores(state.storage, regularSubscriptionAccount);
        for (const [index, dishId] of dishIds.entries()) {
          stores.dish.insert({ id: dishId, mealId, name: `料理${index}`, positionInMeal: index });
          stores.ingredient.insertAdded({
            id: ingredientIds[index] ?? generateRecordId(),
            dishId,
            name: `材料${index}`,
            quantity: index,
            quantitySource: "corrected",
            unit: "g",
            edibleGramsPerUnit: 1,
            positionInDish: 0,
            nutrientSource: { type: "estimated" },
            nutrients: { energy_kcal: index },
          });
        }
        return read(stores);
      });
  });

  test("料理を全部返すこと", async () => {
    const found = await readFromStores(({ dish }) => dish.findMany(dishIds));
    expect(dishIds.map((id) => found.get(id)?.name)).toEqual(
      dishIds.map((_, index) => `料理${index}`),
    );
  });

  test("材料を、材料の ID からも料理の ID からも、自分の栄養と一緒に全部返すこと", async () => {
    const expected = ingredientIds.map((_, index) => ({ energy_kcal: index }));
    const { byId, byDish } = await readFromStores(({ ingredient }) => ({
      byId: ingredient.findMany(ingredientIds),
      byDish: ingredient.findCurrentOfDishes(dishIds),
    }));
    expect(ingredientIds.map((id) => byId.get(id)?.nutrients)).toEqual(expected);
    expect(dishIds.map((id) => byDish.get(id)?.[0]?.nutrients)).toEqual(expected);
  });
});
