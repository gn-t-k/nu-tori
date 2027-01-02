import type { ShopPublication } from "../../../ingredient/domain/ingredient";
import type { IdentifiedShopItem } from "../estimation-provider";
import type { FoundShopItems, ShopItem, ShopItemSize } from "../search-shop-item";

export type PublishedSize = {
  publication: ShopPublication;
  nutrients: ShopItemSize["nutrients"];
};

// writtenItem は使う人の言葉での品。item は、店の品の一覧から選び直した名前のことがある
type Asked = Pick<IdentifiedShopItem, "item" | "size"> & {
  writtenItem: string;
  mentionsTakeout: boolean;
};

export const selectPublishedSize = (
  asked: Asked,
  found: FoundShopItems,
): PublishedSize | undefined => {
  const item = onlyOneOf(listEatInItems(asked, found.items));
  if (item === undefined || found.omittedItems > 0 || !wasAskedForVariantInBrackets(asked, item)) {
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
  { writtenItem, size = "" }: Pick<Asked, "writtenItem" | "size">,
  { name }: ShopItem,
): boolean =>
  [...name.normalize("NFKC").matchAll(/[([<〈【](.*?)[)\]>〉】]/gu)].every(([, bracketed = ""]) =>
    toKey(`${writtenItem}${size}`).includes(toKey(bracketed)),
  );

// 持ち帰りの品は、値の違う店内の品を外食サーバーが読めなかったときにも、それだけで返る。
// 「持ち帰りにせず店で食べた」のような文もあるので、持ち帰りの言葉があるときは、どちらの値か決めない
const listEatInItems = (
  { mentionsTakeout }: Asked,
  items: readonly ShopItem[],
): readonly ShopItem[] => {
  const eatIn = items.filter(({ section = "" }) => !takeoutSection.test(section));
  return mentionsTakeout && eatIn.length < items.length ? [] : eatIn;
};

// 外食サーバーが、持ち帰りだけの表の品の区分の頭に付ける印
const takeoutSection = /^持ち帰り(?: |$)/u;

const selectSize = (
  asked: Asked,
  matched: FoundShopItems["match"],
  item: ShopItem,
): ShopItemSize | undefined => {
  if (matched === "exact") {
    return onlyOneOf(item.sizes);
  }
  const [first, ...others] = item.sizes;
  const isSizeless = others.length === 0 && first?.size === undefined;
  // name は、聞いた言葉に表に無い大きさが混じったときにも返る。そのとき、ふつうの大きさを当てない
  return matched === "name" && toKey(item.name).includes(toKey(asked.item))
    ? asked.size === undefined && isSizeless
      ? first
      : onlyOneOf(
          item.sizes.filter(({ size }) => size !== undefined && isAskedSize(asked.size, size)),
        )
    : undefined;
};

const isAskedSize = (asked: string | undefined, size: string): boolean =>
  asked === undefined ? isRegularSize(size) : toSizeKey(size) === toSizeKey(asked);

const onlyOneOf = <Value>(values: readonly Value[]): Value | undefined =>
  values.length === 1 ? values[0] : undefined;

const isRegularSize = (size: string): boolean =>
  ["並", "普通", "レギュラー", "m"].includes(toSizeKey(size));

const toSizeKey = (size: string): string =>
  size
    .normalize("NFKC")
    .toLowerCase()
    .trim()
    .replace(/(?:サイズ|盛り?)$/u, "");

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
