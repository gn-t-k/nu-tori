import type {
  NutrientSummary,
  NutrientSummaryQuery,
} from "../../src/meal/domain/summarize-nutrients";

const today = "2026-10-10";

type NutrientOfDays = Omit<NutrientSummary["nutrients"][number], "name">;

const nutrients: Partial<Record<NutrientSummaryQuery["nutrients"][number], NutrientOfDays>> = {
  iron_mg: {
    averagePerDay: { type: "at_least", value: 6.8 },
    recordedTotal: { type: "at_least", value: 204 },
    unknownEnergyShare: 0.08,
    topDishes: [
      { dishName: "納豆ごはん", timesEaten: 14, amount: { type: "exactly", value: 25.2 } },
      { dishName: "あさりの味噌汁", timesEaten: 4, amount: { type: "exactly", value: 18.4 } },
      { dishName: "ほうれん草のおひたし", timesEaten: 9, amount: { type: "exactly", value: 14.6 } },
    ],
  },
  zinc_mg: {
    averagePerDay: { type: "at_least", value: 8.1 },
    recordedTotal: { type: "at_least", value: 243 },
    unknownEnergyShare: 0.08,
    topDishes: [
      { dishName: "牛丼", timesEaten: 5, amount: { type: "exactly", value: 26.5 } },
      { dishName: "納豆ごはん", timesEaten: 14, amount: { type: "exactly", value: 22.4 } },
    ],
  },
  vitamin_c_mg: {
    averagePerDay: { type: "at_least", value: 62 },
    recordedTotal: { type: "at_least", value: 1860 },
    unknownEnergyShare: 0.11,
    topDishes: [
      { dishName: "ブロッコリーのサラダ", timesEaten: 6, amount: { type: "exactly", value: 420 } },
      { dishName: "みかん", timesEaten: 8, amount: { type: "exactly", value: 256 } },
    ],
  },
  vitamin_d_ug: {
    averagePerDay: { type: "at_least", value: 7.9 },
    recordedTotal: { type: "at_least", value: 237 },
    unknownEnergyShare: 0.12,
    topDishes: [
      { dishName: "鮭の塩焼き定食", timesEaten: 6, amount: { type: "exactly", value: 153 } },
    ],
  },
  fiber_g: {
    averagePerDay: { type: "exactly", value: 14.2 },
    recordedTotal: { type: "exactly", value: 426 },
    unknownEnergyShare: 0,
    topDishes: [{ dishName: "納豆ごはん", timesEaten: 14, amount: { type: "exactly", value: 91 } }],
  },
  salt_equivalent_g: {
    averagePerDay: { type: "exactly", value: 9.6 },
    recordedTotal: { type: "exactly", value: 288 },
    unknownEnergyShare: 0,
    topDishes: [{ dishName: "ラーメン", timesEaten: 4, amount: { type: "exactly", value: 24.8 } }],
  },
  iodine_ug: {
    averagePerDay: { type: "at_least", value: 22 },
    recordedTotal: { type: "at_least", value: 660 },
    unknownEnergyShare: 0.57,
    topDishes: [
      { dishName: "わかめの味噌汁", timesEaten: 7, amount: { type: "exactly", value: 390 } },
    ],
  },
};

const todayNutrients: typeof nutrients = {
  salt_equivalent_g: {
    averagePerDay: undefined,
    recordedTotal: { type: "at_least", value: 8.5 },
    unknownEnergyShare: 0.1,
    topDishes: [
      { dishName: "鮭の塩焼き定食", timesEaten: 1, amount: { type: "exactly", value: 3.6 } },
    ],
  },
  fiber_g: {
    averagePerDay: undefined,
    recordedTotal: { type: "at_least", value: 15.1 },
    unknownEnergyShare: 0.1,
    topDishes: [],
  },
};

const unknownNutrient: NutrientOfDays = {
  averagePerDay: { type: "unknown" },
  recordedTotal: { type: "unknown" },
  unknownEnergyShare: 1,
  topDishes: [],
};

export const summarizeEvalNutrients = ({
  days,
  nutrients: names,
}: NutrientSummaryQuery): NutrientSummary =>
  days.firstDay >= today
    ? {
        recordedDayCount: 1,
        averagedDayCount: 0,
        nutrients: names.map((name) => ({
          name,
          ...unknownNutrient,
          ...todayNutrients[name],
          averagePerDay: undefined,
        })),
      }
    : {
        recordedDayCount: 30,
        averagedDayCount: 26,
        nutrients: names.map((name) => ({ name, ...(nutrients[name] ?? unknownNutrient) })),
      };
