import type { z } from "zod";
import { namesSetMeal } from "../../domain/names-set-meal";
import type {
  identifiedShopDishSchema,
  photographedShopDishSchema,
} from "./identified-dish-schema";

type PhotographedShopDish = z.output<typeof photographedShopDishSchema>;

export type SettledShopDish = z.output<typeof identifiedShopDishSchema> & {
  includedInShopItem: string | undefined;
};

// セット・定食の公表値は、含まれる料理をまるごと食べたときだけ使う。
// 単品の丼にも、一緒に写った汁物が含まれると答えることがあるので、名前でセットと分かる品にだけ含める
export const settlePhotographedShopItems = (
  dishes: readonly PhotographedShopDish[],
): SettledShopDish[] => {
  const askedItems = dishes.map(({ shopItem }) => shopItem?.item);
  const hasUnknownSet = dishes.some((dish) => {
    const setName = findSetName(dish);
    return setName !== undefined && !askedItems.includes(setName);
  });
  const partlyLeftItems = dishes
    .filter(({ isPartlyLeft }) => isPartlyLeft)
    .map((dish) => dish.shopItem?.item ?? findSetName(dish));
  const canUseShopItems = !hasUnknownSet && !partlyLeftItems.includes(undefined);
  const isUsable = (item: string): boolean => canUseShopItems && !partlyLeftItems.includes(item);
  return dishes.map((dish, index) => {
    const item = dish.shopItem?.item;
    const setName =
      item !== undefined && namesSetMeal(item) && askedItems.indexOf(item) < index
        ? item
        : findSetName(dish);
    return {
      ...dish,
      shopItem:
        item !== undefined && setName === undefined && isUsable(item) ? dish.shopItem : null,
      includedInShopItem:
        setName !== undefined && isUsable(setName) && namesSetMeal(setName) ? setName : undefined,
    };
  });
};

const findSetName = ({ shopItem, shopSetName }: PhotographedShopDish): string | undefined =>
  shopItem === null ? (shopSetName ?? undefined) : undefined;
