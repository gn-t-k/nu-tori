import {
  pushSyncWrites,
  type PushResults,
} from "../../../http/sync-routes/testing/push-sync-writes";
import { updateIngredientWrite } from "../../../ingredient/http/testing/update-ingredient-write";
import { updateDishWrite } from "./update-dish-write";

export const correctDishByWrites = async (
  sessionToken: string,
  { dishId, ingredientIds }: { dishId: string; ingredientIds: readonly string[] },
): Promise<void> => {
  const [firstIngredientId] = ingredientIds;
  if (firstIngredientId === undefined) {
    throw new Error("直す材料が無い");
  }
  const { results } = await (
    await pushSyncWrites(sessionToken, {
      writes: [
        updateIngredientWrite(firstIngredientId, 150),
        updateDishWrite(dishId, {
          name: "かつ丼",
          quantity: {
            value: 1.5,
            proportionedIngredients: ingredientIds.map((ingredientId) => ({
              ingredientId,
              quantity: 120,
            })),
          },
        }),
      ],
    })
  ).json<PushResults>();
  if (results.some(({ result }) => result !== "applied")) {
    throw new Error(`直す書き込みが当たらなかった: ${JSON.stringify(results)}`);
  }
};
