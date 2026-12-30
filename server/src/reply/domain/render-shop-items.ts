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
}: Extract<FoundShopItems, { type: "found" }>): string =>
  [
    `${shop}の品（店が公表している値）。${selectionTexts[selection]}`,
    ...(isStale ? ["この値は、しばらく確かめ直していない"] : []),
    ...items.map(
      ({ name, section, sizes }) =>
        `- ${name}${section === undefined ? "" : `［${section}］`}: ${sizes.map(renderSize).join("／")}`,
    ),
    ...(omittedItemCount === 0 ? [] : [`ほかに ${omittedItemCount}品`]),
  ].join("\n");

type FoundSelection = Extract<FoundShopItems, { type: "found" }>["selection"];

const selectionTexts: Record<FoundSelection, string> = {
  fitting: "次の食事に使える量に収まる品を、たんぱく質の多い順に並べている",
  lightest_because_nothing_fits:
    "1食になる品で、次の食事に使える量に収まるものは無い。軽い品から順に並べている",
  not_judged: "次の食事に使える量が分からないので、収まるかは判断していない",
  asked_item: "尋ねられた品",
};

const renderSize = ({
  size,
  energyKcal,
  proteinG,
  fatG,
  carbohydrateG,
  fits,
}: Extract<FoundShopItems, { type: "found" }>["items"][number]["sizes"][number]): string =>
  `${size === undefined ? "" : `${size} `}${[
    `${formatNumber(energyKcal, 0)} kcal`,
    renderGrams("P", proteinG),
    renderGrams("F", fatG),
    renderGrams("C", carbohydrateG),
  ].join("、")}${fits === false ? "（次の食事に使える量を超える）" : ""}`;

const renderGrams = (label: string, grams: number | undefined): string =>
  grams === undefined ? `${label} 不明` : `${label} ${formatNumber(grams, 1)} g`;
