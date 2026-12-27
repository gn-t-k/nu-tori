import { generateRecordId, type RecordId } from "../../domain/record-id";
import type { RecordChangeTarget } from "../../domain/sync-ledger/record-change-target";
import type { IngredientStore } from "../../ingredient/domain/ingredient-store";
import type { EstimatedDish } from "./estimated-dish";
import type { IngredientAddition } from "./ingredient-addition";

export const addEstimatedIngredient = (
  store: IngredientStore,
  addChange: (change: RecordChangeTarget<"dish" | "ingredient">) => void,
  {
    dishId,
    addition,
    estimated,
  }: {
    dishId: RecordId;
    addition: IngredientAddition;
    estimated: EstimatedDish["ingredients"][number];
  },
): void => {
  const id = generateRecordId();
  const positions = store
    .findCurrentIdsOfDish(dishId)
    .map((currentId) => store.find(currentId)?.positionInDish ?? 0);
  store.insertAdded({
    ...estimated,
    id,
    dishId,
    name: addition.name,
    quantitySource: addition.amount === undefined ? "estimated" : "corrected",
    positionInDish: Math.max(-1, ...positions) + 1,
  });
  addChange({ recordType: "dish", recordId: dishId });
  addChange({ recordType: "ingredient", recordId: id });
};
