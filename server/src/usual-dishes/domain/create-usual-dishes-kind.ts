import { computedRecordKinds } from "../../domain/computed-record-kinds";
import { createComputedKind } from "../../domain/create-computed-kind";
import { readUsualDishes, type UsualDishesReadStores } from "./read-usual-dishes";

export const createUsualDishesKind = (stores: UsualDishesReadStores) =>
  createComputedKind(computedRecordKinds.usualDishes, () => readUsualDishes(stores));
