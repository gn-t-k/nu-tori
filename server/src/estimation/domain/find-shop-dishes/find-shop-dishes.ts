import { R } from "@praha/byethrow";
import { match } from "ts-pattern";
import type { TokenUsage } from "../../../domain/token-usage";
import { shopPublishedBasisGrams } from "../../../ingredient/domain/shop-published-basis-grams";
import type { EstimatedDish } from "../estimated-dish";
import type {
  EstimationProvider,
  IdentifiedDish,
  IdentifiedShopItem,
  ShopItemMatchRequest,
} from "../estimation-provider";
import { findFailedCallUsage } from "../find-failed-call-usage";
import { namesSetMeal } from "../names-set-meal";
import type { FoundShopItems, SearchShopItem, ShopItemQuery } from "../search-shop-item";
import { type PublishedSize, selectPublishedSize } from "./select-published-size";
import { sharesWords } from "./shares-words";

type ShopItemFinder = {
  searchShopItem: SearchShopItem;
  matchShopItem: (request: ShopItemMatchRequest) => ReturnType<EstimationProvider["matchShopItem"]>;
};

type WrittenAboutDishes = { text: string; correctedServings: number | undefined };

// 店の公表値に当たらない料理の shopDish は undefined。使う人の言葉だけを店の手がかりにする
export const findShopDishes = async (
  finder: ShopItemFinder,
  dishes: readonly IdentifiedDish[],
  written: WrittenAboutDishes | undefined,
): Promise<{
  found: { dish: IdentifiedDish; shopDish: EstimatedDish | undefined }[];
  matchShopItemsUsage: TokenUsage | undefined;
}> => {
  const searched = await Promise.all(
    dishes.map(async (dish) => {
      const asked = written === undefined ? undefined : toAskedShopItem(dish, written.text);
      return written === undefined || asked === undefined
        ? { dish, shopDish: undefined, usage: undefined }
        : { dish, ...(await findShopDish(finder, asked, written)) };
    }),
  );
  return {
    found: searched.map(({ dish, shopDish }) => ({ dish, shopDish })),
    matchShopItemsUsage: sumUsages(searched.flatMap(({ usage }) => usage ?? [])),
  };
};

const findShopDish = async (
  finder: ShopItemFinder,
  asked: IdentifiedShopItem,
  written: WrittenAboutDishes,
): Promise<{ shopDish: EstimatedDish | undefined; usage: TokenUsage | undefined }> => {
  const { item, found, usage } = await searchByMenuName(finder, asked, written.text);
  const published =
    found === undefined
      ? undefined
      : selectPublishedSize(
          {
            item,
            size: asked.size,
            writtenItem: asked.item,
            mentionsTakeout: mentionsTakeout(written.text),
          },
          found,
        );
  return {
    shopDish:
      published === undefined
        ? undefined
        : composeShopDish(published, written.correctedServings ?? asked.servings),
    usage,
  };
};

type Searched = {
  item: string;
  found: FoundShopItems | undefined;
  usage: TokenUsage | undefined;
};

const searchByMenuName = async (
  { searchShopItem, matchShopItem }: ShopItemFinder,
  asked: IdentifiedShopItem,
  writtenText: string,
): Promise<Searched> =>
  match(await searchShopItem(toQuery(asked)))
    .returnType<Searched | Promise<Searched>>()
    .with({ type: "found" }, ({ found }) => ({ item: asked.item, found, usage: undefined }))
    .with({ type: "unavailable" }, () => ({
      item: asked.item,
      found: undefined,
      usage: undefined,
    }))
    .with({ type: "not_on_menu" }, async ({ menuItemNames }) => {
      const { item, size } = asked;
      const matched = await matchShopItem({ writtenText, item, size, menuItemNames });
      if (R.isFailure(matched)) {
        return { item, found: undefined, usage: findFailedCallUsage(matched.error) };
      }
      const {
        output: { itemName },
        usage,
      } = matched.value;
      if (
        itemName === undefined ||
        !menuItemNames.includes(itemName) ||
        namesSetMeal(itemName) !== namesSetMeal(item) ||
        !sharesWords(item, itemName)
      ) {
        return { item, found: undefined, usage };
      }
      const searched = await searchShopItem(toQuery({ ...asked, item: itemName }));
      return {
        item: itemName,
        found: searched.type === "found" ? searched.found : undefined,
        usage,
      };
    })
    .exhaustive();

const sumUsages = (usages: readonly TokenUsage[]): TokenUsage | undefined =>
  usages.length === 0
    ? undefined
    : {
        type: "uncached",
        inputTokens: usages.reduce((sum, { inputTokens }) => sum + inputTokens, 0),
        outputTokens: usages.reduce((sum, { outputTokens }) => sum + outputTokens, 0),
      };

const mentionsTakeout = (writtenText: string): boolean =>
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
