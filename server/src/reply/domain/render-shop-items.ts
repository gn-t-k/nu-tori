import { match } from "ts-pattern";
import type { FoundShopItems } from "./find-shop-items";
import { formatNumber } from "./format-nutrients";

export const renderShopItems = (found: FoundShopItems): string =>
  match(found)
    .with({ type: "found" }, renderFound)
    .with(
      { type: "choose_shop" },
      ({ shops }) => `どの店か決まらない。次のどれかを尋ねる: ${shops.join("、")}`,
    )
    .with({ type: "not_on_menu" }, ({ shop }) => `${shop}の公表している表に、その品は無い`)
    .with({ type: "pending" }, () => "この店の値は調べているところで、まだ分からない")
    .with({ type: "unavailable" }, () => "この店の値は分からない")
    .exhaustive();

const renderFound = ({
  shop,
  isStale,
  selection,
  items,
  omittedItemCount,
  lightItems,
}: Found): string =>
  [
    `${shop}の品（店が公表している値）。${selectionTexts[selection]}`,
    ...(isStale ? ["この値は、しばらく確かめ直していない"] : []),
    ...items.map(renderItem),
    ...(omittedItemCount === 0 ? [] : [`ほかに ${omittedItemCount}品`]),
    ...(lightItems.length === 0
      ? []
      : ["", lightItemTexts[selection], ...lightItems.map(renderItem)]),
  ].join("\n");

type Found = Extract<FoundShopItems, { type: "found" }>;

const renderItem = ({ name, section, sizes }: Found["items"][number]): string =>
  `- ${name}${section === undefined ? "" : `［${section}］`}: ${sizes.map(renderSize).join("／")}`;

const selectionTexts: Record<Found["selection"], string> = {
  fitting:
    "次の食事に使えるカロリーに収まる品を、残りのたんぱく質・脂質・炭水化物に合う順に並べている",
  closest_because_nothing_fits:
    "1食になる品で、次の食事に使える量に収まるものは無い。はみ出しの小さい順に並べている",
  not_judged:
    "次の食事に使える量が分からないので、収まるかは判断していない。たんぱく質の割合の高い順に並べている",
  asked_item: "尋ねられた品",
};

const lightItemTexts: Record<Found["selection"], string> = {
  fitting: "いちばん上の品に、どれか1つを足しても収まる軽い品",
  closest_because_nothing_fits: "どれか1つだけで軽く済ませるときの品",
  not_judged: "軽い品",
  asked_item: "軽い品",
};

const renderSize = ({
  size,
  energyKcal,
  proteinG,
  fatG,
  carbohydrateG,
  fits,
}: Found["items"][number]["sizes"][number]): string =>
  `${size === undefined ? "" : `${size} `}${[
    `${formatNumber(energyKcal, 0)} kcal`,
    renderGrams("P", proteinG),
    renderGrams("F", fatG),
    renderGrams("C", carbohydrateG),
  ].join("、")}${fits === false ? "（次の食事に使える量を超える）" : ""}`;

const renderGrams = (label: string, grams: number | undefined): string =>
  grams === undefined ? `${label} 不明` : `${label} ${formatNumber(grams, 1)} g`;
