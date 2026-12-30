import { shopPublishedBasisGrams } from "../../../ingredient/domain/shop-published-basis-grams";
import type { EstimatedDish } from "../estimated-dish";
import type { IdentifiedDish, IdentifiedShopItem } from "../estimation-provider";
import type { SearchShopItem, ShopItemQuery } from "../search-shop-item";
import { type PublishedSize, selectPublishedSize } from "./select-published-size";

// 店の公表値に当たらない料理は undefined。使う人の言葉だけを店の手がかりにする
export const findShopDishes = (
  searchShopItem: SearchShopItem,
  dishes: readonly IdentifiedDish[],
  written: { text: string; correctedServings: number | undefined } | undefined,
): Promise<(EstimatedDish | undefined)[]> =>
  Promise.all(
    dishes.map(async (dish) => {
      const asked = written === undefined ? undefined : toAskedShopItem(dish, written.text);
      if (asked === undefined) {
        return undefined;
      }
      const found = await searchShopItem(toQuery(asked));
      const published =
        found === undefined
          ? undefined
          : selectPublishedSize(
              { ...asked, mentionsTakeout: mentionsTakeout(written?.text) },
              found,
            );
      return published === undefined
        ? undefined
        : composeShopDish(published, written?.correctedServings ?? asked.servings);
    }),
  );

const mentionsTakeout = (writtenText = ""): boolean =>
  /持ち?帰|もち帰|持ちかえ|もちかえ|テイクアウト|宅配|デリバリー|出前|ウーバー/u.test(writtenText);

const toAskedShopItem = (
  { shopItem, ingredients }: IdentifiedDish,
  writtenText: string,
): IdentifiedShopItem | undefined => {
  if (
    shopItem === undefined ||
    ingredients.some(({ nutritionLabel }) => nutritionLabel !== undefined)
  ) {
    return undefined;
  }
  const shop = shopItem.shop.trim();
  const item = shopItem.item.trim();
  const size = shopItem.size?.trim();
  return shop !== "" &&
    writtenText.includes(shop) &&
    item !== "" &&
    Number.isFinite(shopItem.servings) &&
    shopItem.servings > 0
    ? { shop, item, size: size === "" ? undefined : size, servings: shopItem.servings }
    : undefined;
};

const toQuery = ({ shop, item, size }: IdentifiedShopItem): ShopItemQuery => ({
  shop,
  item: size === undefined ? item : `${item} ${size}`,
});

const composeShopDish = (
  { publication, nutrients }: PublishedSize,
  servings: number,
): EstimatedDish => {
  const { shop, item, size } = publication;
  const name = size === undefined ? item : `${item} ${size}`;
  const amount = { quantity: servings, unit: "食" };
  return {
    name: `${name}（${shop}）`,
    ...amount,
    ingredients: [
      {
        name,
        ...amount,
        edibleGramsPerUnit: shopPublishedBasisGrams,
        nutrientSource: { type: "shop_published", publication },
        nutrients,
      },
    ],
  };
};
