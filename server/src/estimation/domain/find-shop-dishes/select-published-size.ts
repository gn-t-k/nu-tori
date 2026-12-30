import type { ShopPublication } from "../../../ingredient/domain/ingredient";
import type { IdentifiedShopItem } from "../estimation-provider";
import type { FoundShopItems, ShopItem, ShopItemSize } from "../search-shop-item";

export type PublishedSize = {
  publication: ShopPublication;
  nutrients: ShopItemSize["nutrients"];
};

export const selectPublishedSize = (
  asked: Pick<IdentifiedShopItem, "item" | "size">,
  found: FoundShopItems,
): PublishedSize | undefined => {
  const [item, ...otherItems] = found.items;
  if (
    item === undefined ||
    otherItems.length > 0 ||
    found.omittedItems > 0 ||
    !wasAskedForVariantInBrackets(asked, item) ||
    (isTakeoutOnly(item) && !takeoutWords.test(`${asked.item}${asked.size ?? ""}`))
  ) {
    return undefined;
  }
  const size = selectSize(asked, found.match, item);
  return size === undefined || !hasMainNutrients(size)
    ? undefined
    : {
        publication: {
          shop: found.shop,
          item: item.name,
          section: item.section,
          size: size.size,
          url: found.url,
          checkedAt: found.checkedAt,
          valuesChangedAt: size.valuesChangedAt,
        },
        nutrients: size.nutrients,
      };
};

const wasAskedForVariantInBrackets = (
  { item, size = "" }: Pick<IdentifiedShopItem, "item" | "size">,
  { name }: ShopItem,
): boolean =>
  [...name.normalize("NFKC").matchAll(/[([<〈【](.*?)[)\]>〉】]/gu)].every(([, bracketed = ""]) =>
    toKey(`${item}${size}`).includes(toKey(bracketed)),
  );

// 持ち帰りの値だけが返るのは、値の違う店内の品を外食サーバーが読めなかったときでもある
const isTakeoutOnly = ({ section = "" }: ShopItem): boolean =>
  takeoutWords.test(section) && !/店内|イートイン/u.test(section);

const takeoutWords = /持ち?帰り|テイクアウト|宅配|デリバリー|出前/u;

const selectSize = (
  asked: Pick<IdentifiedShopItem, "item" | "size">,
  matched: FoundShopItems["match"],
  item: ShopItem,
): ShopItemSize | undefined => {
  if (matched === "exact") {
    return onlyOneOf(item.sizes);
  }
  // name は、聞いた言葉に表に無い大きさが混じったときにも返る。そのとき、ふつうの大きさを当てない
  return matched === "name" &&
    asked.size === undefined &&
    toKey(item.name).includes(toKey(asked.item))
    ? onlyOneOf(item.sizes.filter(({ size }) => size !== undefined && isRegularSize(size)))
    : undefined;
};

const onlyOneOf = <Value>(values: readonly Value[]): Value | undefined =>
  values.length === 1 ? values[0] : undefined;

const isRegularSize = (size: string): boolean =>
  ["並", "普通", "レギュラー", "m"].includes(
    size
      .normalize("NFKC")
      .toLowerCase()
      .trim()
      .replace(/(?:サイズ|盛り?)$/u, ""),
  );

// 外食サーバーの照合と同じく、かなの違いと記号を無視する
const toKey = (name: string): string =>
  name
    .normalize("NFKC")
    .toLowerCase()
    .replaceAll(/[^\p{L}\p{N}]/gu, "")
    .replaceAll(/[ぁ-ゖ]/gu, (kana) => String.fromCodePoint((kana.codePointAt(0) ?? 0) + 0x60));

const hasMainNutrients = ({ nutrients }: ShopItemSize): boolean =>
  nutrients.energy_kcal !== undefined &&
  nutrients.protein_g !== undefined &&
  nutrients.fat_g !== undefined &&
  nutrients.carbohydrate_g !== undefined;
