import { match } from "ts-pattern";
import type { ComparedFood } from "./compare-with-remaining";
import type { FoundShopItems, JudgedSize } from "./find-shop-items";
import { formatNumber } from "./format-nutrients";

export const renderShopItems = (found: FoundShopItems): string =>
  match(found)
    .with({ type: "found" }, renderFound)
    .with(
      { type: "choose_shop" },
      ({ shops }) => `どの店か決まらない。次のどれかを尋ねる: ${shops.join("、")}`,
    )
    .with({ type: "not_on_menu" }, ({ shop }) => `${shop}の公表している表に、その品は無い`)
    .with(
      { type: "pending" },
      () => `この店の値は調べているところで、まだ分からない。${answerFromPhoto}`,
    )
    .with({ type: "unavailable" }, () => `この店の値は分からない。${answerFromPhoto}`)
    .exhaustive();

const answerFromPhoto =
  "メニューの写真があるなら、店の値が分からないことには触れず、写真の品で答える";

export const renderComparedFoods = (foods: readonly ComparedFood[]): string =>
  [
    foods.every(({ amount: { fits } }) => fits === undefined)
      ? selectionTexts.not_judged
      : "次の食事に使える量の残りに合う順に並べている。超えると書いていない候補は収まる",
    ...foods.map(
      ({ name, estimated, amount }) =>
        `- ${name}［${estimated ? "見積もり" : "書かれていた値"}］: ${renderSize(amount)}`,
    ),
    "",
    "見積もった値は「約700 kcal」のように50 kcal きざみで書き、見積もりだと1回だけ添える。",
  ].join("\n");

const renderFound = ({
  shop,
  isStale,
  selection,
  items,
  omittedItemCount,
  lightItems,
  lightItemsAddTo,
}: Found): string =>
  [
    `${shop}の品（店が公表している値）。${selectionTexts[selection]}`,
    ...(isStale ? ["この値は、しばらく確かめ直していない"] : []),
    ...items.map(renderItem),
    ...(omittedItemCount === 0 ? [] : [`ほかに ${omittedItemCount}品`]),
    ...(lightItems.length === 0
      ? []
      : [
          "",
          lightItemsAddTo === undefined
            ? "どれか1つだけで軽く済ませるときの品"
            : `${[lightItemsAddTo.name, lightItemsAddTo.size.size].filter((part) => part !== undefined).join(" ")}に、どれか1つを足してもカロリーが収まる軽い品`,
          ...lightItems.map(renderLightItem),
        ]),
  ].join("\n");

type Found = Extract<FoundShopItems, { type: "found" }>;

const renderItem = ({ sizes, ...item }: Found["items"][number]): string =>
  `${renderItemName(item)}: ${sizes.map(renderSize).join("／")}`;

const renderLightItem = ({ sizes, ...item }: Found["lightItems"][number]): string =>
  `${renderItemName(item)}: ${sizes
    .map(
      ({ total, ...size }) =>
        `${renderSize(size)}${total === undefined ? "" : `。足した合計 ${renderSize(total)}`}`,
    )
    .join("／")}`;

const renderItemName = ({ name, section }: Omit<Found["items"][number], "sizes">): string =>
  `- ${name}${section === undefined ? "" : `［${section}］`}`;

const selectionTexts: Record<Found["selection"], string> = {
  fitting:
    "次の食事に使えるカロリーに収まる品を、残りのたんぱく質・脂質・炭水化物に合う順に並べている",
  closest_because_nothing_fits:
    "1食になる品で、次の食事に使える量に収まるものは無い。残りに近い順に並べている",
  not_judged:
    "次の食事に使える量が分からないので、収まるかは判断していない。たんぱく質の割合の高い順に並べている",
  asked_item: "尋ねられた品",
};

const renderSize = ({
  size,
  energyKcal,
  proteinG,
  fatG,
  carbohydrateG,
  fits,
  exceeding,
}: JudgedSize): string => {
  const exceedingTexts = [
    ...(fits === false ? ["カロリー"] : []),
    ...exceeding.map((nutrient) => nutrientTexts[nutrient]),
  ];
  return `${size === undefined ? "" : `${size} `}${[
    `${formatNumber(energyKcal, 0)} kcal`,
    renderGrams("P", proteinG),
    renderGrams("F", fatG),
    renderGrams("C", carbohydrateG),
  ].join(
    "、",
  )}${exceedingTexts.length === 0 ? "" : `（${exceedingTexts.join("と")}が次の食事に使える量を超える）`}`;
};

const nutrientTexts: Record<JudgedSize["exceeding"][number], string> = {
  fat: "脂質",
  carbohydrate: "炭水化物",
};

const renderGrams = (label: string, grams: number | undefined): string =>
  grams === undefined ? `${label} 不明` : `${label} ${formatNumber(grams, 1)} g`;
