import type { DaySituation, MainNutrition } from "../../../day-situation/domain";
import type {
  ListShopMenu,
  ShopMenuAnswer,
  ShopMenuItem,
  ShopMenuQuery,
  ShopMenuSize,
} from "../list-shop-menu";

type FoundShopItem = Omit<ShopMenuItem, "sizes"> & {
  sizes: readonly (ShopMenuSize & { fits: boolean | undefined })[];
};

export type FoundShopItems =
  | Exclude<ShopMenuAnswer, { type: "found" }>
  | {
      type: "found";
      shop: string;
      isStale: boolean;
      selection: "fitting" | "closest_because_nothing_fits" | "not_judged" | "asked_item";
      items: readonly FoundShopItem[];
      omittedItemCount: number;
      lightItems: readonly FoundShopItem[];
    };

export const findShopItems = async (
  listShopMenu: ListShopMenu,
  daySituation: Pick<DaySituation, "dayTotal" | "guide" | "upcoming">,
  query: ShopMenuQuery,
): Promise<FoundShopItems> => {
  const answer = await listShopMenu(query);
  if (answer.type !== "found") {
    return answer;
  }
  const allowance = computeAllowanceOfNextMeal(daySituation);
  const { selection, items, lightItems } =
    query.item === undefined
      ? selectForNextMeal(keepOrderableItems(answer.items, daySituation.upcoming), allowance)
      : { selection: "asked_item" as const, items: answer.items, lightItems: [] };
  const judgeSizes = ({ sizes, ...item }: ShopMenuItem): FoundShopItem => ({
    ...item,
    sizes: sizes.map((size) => ({
      ...size,
      fits: allowance === undefined ? undefined : size.energyKcal <= allowance.energyKcal,
    })),
  });
  return {
    type: "found",
    shop: answer.shop,
    isStale: answer.isStale,
    selection,
    items: items.slice(0, maximumItems).map(judgeSizes),
    omittedItemCount: Math.max(0, items.length - maximumItems),
    lightItems: lightItems.slice(0, maximumLightItems).map(judgeSizes),
  };
};

const maximumItems = 12;
const maximumLightItems = 6;

const computeAllowanceOfNextMeal = ({
  dayTotal,
  guide,
  upcoming: { slots },
}: Pick<DaySituation, "dayTotal" | "guide" | "upcoming">): MainNutrition | undefined =>
  dayTotal === undefined || guide === undefined || slots.length === 0
    ? undefined
    : {
        energyKcal: (guide.energyKcal - dayTotal.energyKcal) / slots.length,
        protein: (guide.protein - dayTotal.protein) / slots.length,
        fat: (guide.fat - dayTotal.fat) / slots.length,
        carbohydrate: (guide.carbohydrate - dayTotal.carbohydrate) / slots.length,
      };

const keepOrderableItems = (
  menu: readonly ShopMenuItem[],
  { slots }: DaySituation["upcoming"],
): readonly ShopMenuItem[] => {
  const orderable = keepSizes(menu, ({ size }, { section, name }) => {
    const label = [section, name, size].join(" ");
    return !notForAdultsEatingHere.test(label) && (slots[0] === "朝" || !breakfast.test(label));
  });
  return orderable.length === 0 ? menu : orderable;
};

const notForAdultsEatingHere =
  /お子[様さ]|おこさま|キッズ|ちびっこ|冷凍|物販|[gｇlｌcｃ]\s*(?:あ|当)たり/u;
const breakfast = /朝|モーニング/u;

const selectForNextMeal = (
  menu: readonly ShopMenuItem[],
  allowance: MainNutrition | undefined,
): {
  selection: "fitting" | "closest_because_nothing_fits" | "not_judged";
  items: readonly ShopMenuItem[];
  lightItems: readonly ShopMenuItem[];
} => {
  const itemsAsOneMeal = keepSizes(menu, ({ energyKcal }) => minimumKcalAsOneMeal <= energyKcal);
  const candidates = itemsAsOneMeal.length === 0 ? menu : itemsAsOneMeal;
  if (allowance === undefined) {
    return {
      selection: "not_judged",
      items: sortByHighest(candidates, computeProteinShare),
      lightItems: [],
    };
  }
  const lightItems =
    itemsAsOneMeal.length === 0
      ? []
      : keepSizes(
          menu,
          ({ energyKcal, proteinG = 0 }) =>
            energyKcal < minimumKcalAsOneMeal && minimumProteinOfLightItem <= proteinG,
        );
  const fitting = sortByMatch(keepFitting(candidates, allowance), allowance);
  const bestSize = fitting[0]?.sizes.toSorted(
    (a, b) => computeMatch(b, allowance) - computeMatch(a, allowance),
  )[0];
  if (bestSize === undefined) {
    const fittingLightItems = keepFitting(lightItems, allowance);
    return {
      selection: "closest_because_nothing_fits",
      items: sortByMatch(candidates, allowance),
      lightItems: sortByMatch(
        fittingLightItems.length === 0 ? lightItems : fittingLightItems,
        allowance,
      ),
    };
  }
  const allowanceBesideBest = {
    energyKcal: allowance.energyKcal - bestSize.energyKcal,
    protein: allowance.protein - (bestSize.proteinG ?? 0),
    fat: allowance.fat - (bestSize.fatG ?? 0),
    carbohydrate: allowance.carbohydrate - (bestSize.carbohydrateG ?? 0),
  };
  return {
    selection: "fitting",
    items: fitting,
    lightItems: sortByMatch(keepFitting(lightItems, allowanceBesideBest), allowanceBesideBest),
  };
};

const minimumKcalAsOneMeal = 300;
const minimumProteinOfLightItem = 5;

const keepSizes = (
  items: readonly ShopMenuItem[],
  keeps: (size: ShopMenuSize, item: ShopMenuItem) => boolean,
): ShopMenuItem[] =>
  items
    .map((item) => ({ ...item, sizes: item.sizes.filter((size) => keeps(size, item)) }))
    .filter(({ sizes }) => sizes.length > 0);

const keepFitting = (items: readonly ShopMenuItem[], allowance: MainNutrition): ShopMenuItem[] =>
  keepSizes(items, ({ energyKcal }) => energyKcal <= allowance.energyKcal);

const sortByMatch = (items: readonly ShopMenuItem[], allowance: MainNutrition): ShopMenuItem[] =>
  sortByHighest(items, (size) => computeMatch(size, allowance));

const sortByHighest = (
  items: readonly ShopMenuItem[],
  compute: (size: ShopMenuSize) => number,
): ShopMenuItem[] => {
  const highest = ({ sizes }: ShopMenuItem): number => Math.max(...sizes.map(compute));
  return items.toSorted((a, b) => highest(b) - highest(a));
};

// kcal にそろえて比べる。たんぱく質を3倍に数えないと、脂質の少ない甘い飲み物やお粥が、鶏肉の品より上に来る
const computeMatch = (
  { energyKcal, proteinG = 0, fatG = 0, carbohydrateG = 0 }: ShopMenuSize,
  allowance: MainNutrition,
): number =>
  3 * 4 * Math.min(proteinG, Math.max(0, allowance.protein)) -
  9 * Math.max(0, fatG - allowance.fat) -
  4 * Math.max(0, carbohydrateG - allowance.carbohydrate) -
  Math.max(0, energyKcal - allowance.energyKcal);

const computeProteinShare = ({ energyKcal, proteinG = 0 }: ShopMenuSize): number =>
  energyKcal === 0 ? 0 : (4 * proteinG) / energyKcal;
