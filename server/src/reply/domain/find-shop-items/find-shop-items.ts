import type { DaySituation } from "../../../day-situation/domain";
import type {
  ListShopMenu,
  ShopMenuAnswer,
  ShopMenuItem,
  ShopMenuQuery,
  ShopMenuSize,
} from "../list-shop-menu";

export type FoundShopItems =
  | Exclude<ShopMenuAnswer, { type: "found" }>
  | {
      type: "found";
      shop: string;
      isStale: boolean;
      selection: "fitting" | "lightest_because_nothing_fits" | "not_judged" | "asked_item";
      items: readonly (Omit<ShopMenuItem, "sizes"> & {
        sizes: readonly (ShopMenuSize & { fits: boolean | undefined })[];
      })[];
      omittedItemCount: number;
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
  const maximumKcal = computeMaximumKcalOfNextMeal(daySituation);
  const { selection, items } =
    query.item === undefined
      ? selectForNextMeal(answer.items, maximumKcal)
      : { selection: "asked_item" as const, items: answer.items };
  return {
    type: "found",
    shop: answer.shop,
    isStale: answer.isStale,
    selection,
    items: items.slice(0, maximumItems).map(({ sizes, ...item }) => ({
      ...item,
      sizes: sizes.map((size) => ({
        ...size,
        fits: maximumKcal === undefined ? undefined : size.energyKcal <= maximumKcal,
      })),
    })),
    omittedItemCount: Math.max(0, items.length - maximumItems),
  };
};

const maximumItems = 12;

const computeMaximumKcalOfNextMeal = ({
  dayTotal,
  guide,
  upcoming: { slots },
}: Pick<DaySituation, "dayTotal" | "guide" | "upcoming">): number | undefined =>
  dayTotal === undefined || guide === undefined || slots.length === 0
    ? undefined
    : (guide.energyKcal - dayTotal.energyKcal) / slots.length;

const selectForNextMeal = (
  menu: readonly ShopMenuItem[],
  maximumKcal: number | undefined,
): {
  selection: "fitting" | "lightest_because_nothing_fits" | "not_judged";
  items: readonly ShopMenuItem[];
} => {
  const mainItems = keepSizes(menu, ({ energyKcal }) => minimumMainKcal <= energyKcal);
  const candidates = mainItems.length === 0 ? menu : mainItems;
  if (maximumKcal === undefined) {
    return { selection: "not_judged", items: candidates.toSorted(byProteinDescending) };
  }
  const fitting = keepSizes(candidates, ({ energyKcal }) => energyKcal <= maximumKcal);
  return fitting.length === 0
    ? {
        selection: "lightest_because_nothing_fits",
        items: candidates.toSorted((a, b) => lightestKcal(a) - lightestKcal(b)),
      }
    : { selection: "fitting", items: fitting.toSorted(byProteinDescending) };
};

// 小鉢・飲み物・トッピングだけを並べて、1食として勧めないため
const minimumMainKcal = 300;

const keepSizes = (
  items: readonly ShopMenuItem[],
  keeps: (size: ShopMenuSize) => boolean,
): ShopMenuItem[] =>
  items
    .map((item) => ({ ...item, sizes: item.sizes.filter(keeps) }))
    .filter(({ sizes }) => sizes.length > 0);

const byProteinDescending = (a: ShopMenuItem, b: ShopMenuItem): number =>
  highestProtein(b) - highestProtein(a);

const highestProtein = ({ sizes }: ShopMenuItem): number =>
  Math.max(...sizes.map(({ proteinG }) => proteinG ?? 0));

const lightestKcal = ({ sizes }: ShopMenuItem): number =>
  Math.min(...sizes.map(({ energyKcal }) => energyKcal));
