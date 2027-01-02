import type { DailyGuideAmounts } from "./daily-guide-amounts";

export const isSameDailyGuideAmounts = (a: DailyGuideAmounts, b: DailyGuideAmounts): boolean =>
  a.energyKcal === b.energyKcal &&
  a.proteinG === b.proteinG &&
  a.fatG === b.fatG &&
  a.carbohydrateG === b.carbohydrateG;
