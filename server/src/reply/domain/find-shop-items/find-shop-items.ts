import type { DaySituation, MainNutrition } from "../../../day-situation/domain";
import type {
  ListShopMenu,
  ShopMenuAnswer,
  ShopMenuItem,
  ShopMenuQuery,
  ShopMenuSize,
} from "../list-shop-menu";

type FoundShopItem = Omit<ShopMenuItem, "sizes"> & {
  sizes: readonly JudgedSize[];
};

export type JudgedSize = ShopMenuSize & {
  fits: boolean | undefined;
  exceeding: readonly ("fat" | "carbohydrate")[];
};

export type FoundShopItems =
  | Exclude<ShopMenuAnswer, { type: "found" }>
  | ({ type: "found"; shop: string; isStale: boolean } & JudgedMenu);

type JudgedMenu = {
  selection: "fitting" | "closest_because_nothing_fits" | "not_judged" | "asked_item";
  items: readonly FoundShopItem[];
  omittedItemCount: number;
  lightItems: readonly (Omit<ShopMenuItem, "sizes"> & {
    sizes: readonly (JudgedSize & { total: JudgedSize | undefined })[];
  })[];
  lightItemsAddTo: ItemToAddTo | undefined;
};

type ItemToAddTo = { name: string; size: ShopMenuSize };

export const findShopItems = async (
  listShopMenu: ListShopMenu,
  daySituation: DaySituationToJudge,
  query: ShopMenuQuery,
): Promise<FoundShopItems> => {
  const answer = await listShopMenu(query);
  return answer.type === "found"
    ? {
        type: "found",
        shop: answer.shop,
        isStale: answer.isStale,
        ...judgeMenu(answer.items, daySituation, query.item),
      }
    : answer;
};

type DaySituationToJudge = Pick<DaySituation, "dayTotal" | "guide" | "upcoming">;

const judgeMenu = (
  menu: readonly ShopMenuItem[],
  daySituation: DaySituationToJudge,
  askedItem: string | undefined,
): JudgedMenu => {
  const allowance = computeAllowanceOfNextMeal(daySituation);
  const { selection, items, lightItems, lightItemsAddTo } =
    askedItem === undefined
      ? selectForNextMeal(keepOrderableItems(menu, daySituation.upcoming), allowance)
      : {
          selection: "asked_item" as const,
          items: menu,
          lightItems: [],
          lightItemsAddTo: undefined,
        };
  const judge = (size: ShopMenuSize): JudgedSize => judgeSize(size, allowance);
  return {
    selection,
    items: items
      .slice(0, maximumItems)
      .map(({ sizes, ...item }) => ({ ...item, sizes: sizes.map(judge) })),
    omittedItemCount: Math.max(0, items.length - maximumItems),
    lightItems: lightItems.slice(0, maximumLightItems).map(({ sizes, ...item }) => ({
      ...item,
      sizes: sizes.map((size) => ({
        ...judge(size),
        total:
          lightItemsAddTo === undefined ? undefined : judge(addSizes(lightItemsAddTo.size, size)),
      })),
    })),
    lightItemsAddTo,
  };
};

export const judgeForNextMeal = <TSize extends ShopMenuSize>(
  sizes: readonly TSize[],
  daySituation: DaySituationToJudge,
): (TSize & JudgedSize)[] => {
  const allowance = computeAllowanceOfNextMeal(daySituation);
  const compute = (size: ShopMenuSize): number =>
    allowance === undefined ? computeProteinShare(size) : computeMatch(size, allowance);
  return sizes
    .toSorted((a, b) => compute(b) - compute(a))
    .map((size) => ({ ...size, ...judgeSize(size, allowance) }));
};

const judgeSize = (size: ShopMenuSize, allowance: MainNutrition | undefined): JudgedSize => ({
  ...size,
  fits: allowance === undefined ? undefined : size.energyKcal <= allowance.energyKcal,
  exceeding:
    allowance === undefined
      ? []
      : [
          ...((size.fatG ?? 0) > Math.max(0, allowance.fat) + negligibleExcessG.fat
            ? ["fat" as const]
            : []),
          ...((size.carbohydrateG ?? 0) >
          Math.max(0, allowance.carbohydrate) + negligibleExcessG.carbohydrate
            ? ["carbohydrate" as const]
            : []),
        ],
});

const negligibleExcessG = { fat: 3, carbohydrate: 10 };

const addSizes = (a: ShopMenuSize, b: ShopMenuSize): ShopMenuSize => ({
  size: undefined,
  energyKcal: a.energyKcal + b.energyKcal,
  proteinG: addKnown(a.proteinG, b.proteinG),
  fatG: addKnown(a.fatG, b.fatG),
  carbohydrateG: addKnown(a.carbohydrateG, b.carbohydrateG),
});

const addKnown = (a: number | undefined, b: number | undefined): number | undefined =>
  a === undefined || b === undefined ? undefined : a + b;

const maximumItems = 12;
const maximumLightItems = 6;

const computeAllowanceOfNextMeal = ({
  dayTotal,
  guide,
  upcoming: { slots },
}: DaySituationToJudge): MainNutrition | undefined =>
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
  const isBreakfastOver = slots[0] !== undefined && slots[0] !== "朝";
  const orderable = keepSizes(menu, ({ size }, { section, name }) => {
    const label = [section, name, size].join(" ");
    return !notForAdultsEatingHere.test(label) && (!isBreakfastOver || !breakfast.test(label));
  });
  return orderable.length === 0 ? menu : orderable;
};

const notForAdultsEatingHere =
  /お子[様さ]|おこさま|キッズ|ちびっこ|冷凍|物販|[gｇlｌcｃ]\s*(?:あ|当)たり/u;
const breakfast = /朝(?!採|どれ|獲|びき|挽|鮮)|モーニング/u;

const selectForNextMeal = (
  menu: readonly ShopMenuItem[],
  allowance: MainNutrition | undefined,
): {
  selection: "fitting" | "closest_because_nothing_fits" | "not_judged";
  items: readonly ShopMenuItem[];
  lightItems: readonly ShopMenuItem[];
  lightItemsAddTo: ItemToAddTo | undefined;
} => {
  const itemsAsOneMeal = keepSizes(menu, ({ energyKcal }) => minimumKcalAsOneMeal <= energyKcal);
  const candidates = itemsAsOneMeal.length === 0 ? menu : itemsAsOneMeal;
  if (allowance === undefined) {
    return {
      selection: "not_judged",
      items: sortByHighest(candidates, computeProteinShare),
      lightItems: [],
      lightItemsAddTo: undefined,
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
  const best = fitting[0];
  const bestSize = best?.sizes.toSorted(
    (a, b) => computeMatch(b, allowance) - computeMatch(a, allowance),
  )[0];
  if (best === undefined || bestSize === undefined) {
    const fittingLightItems = keepFitting(lightItems, allowance);
    return {
      selection: "closest_because_nothing_fits",
      items: sortByMatch(candidates, allowance),
      lightItems: sortByMatch(
        fittingLightItems.length === 0 ? lightItems : fittingLightItems,
        allowance,
      ),
      lightItemsAddTo: undefined,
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
    lightItemsAddTo: { name: best.name, size: bestSize },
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

const proteinWeight = 3;

const computeMatch = (
  { energyKcal, proteinG = 0, fatG = 0, carbohydrateG = 0 }: ShopMenuSize,
  allowance: MainNutrition,
): number =>
  proteinWeight * 4 * Math.min(proteinG, Math.max(0, allowance.protein)) -
  9 * Math.max(0, fatG - allowance.fat) -
  4 * Math.max(0, carbohydrateG - allowance.carbohydrate) -
  Math.max(0, energyKcal - allowance.energyKcal);

const computeProteinShare = ({ energyKcal, proteinG = 0 }: ShopMenuSize): number =>
  energyKcal === 0 ? 0 : (4 * proteinG) / energyKcal;
