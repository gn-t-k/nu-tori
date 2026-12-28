export type MealSlot = "朝" | "昼" | "間食" | "夜";

const slotStarts: readonly { slot: MealSlot; startsAt: string }[] = [
  { slot: "間食", startsAt: "00:00" },
  { slot: "朝", startsAt: "04:00" },
  { slot: "昼", startsAt: "10:30" },
  { slot: "間食", startsAt: "15:00" },
  { slot: "夜", startsAt: "17:00" },
];

const mainSlotStarts = slotStarts.filter(({ slot }) => slot !== "間食");

export const computeMealSlot = (localTime: string): MealSlot =>
  slotStarts.findLast(({ startsAt }) => startsAt <= localTime)?.slot ?? "間食";

export const findUpcomingMainSlots = (localTime: string): MealSlot[] =>
  mainSlotStarts.filter(({ startsAt }) => startsAt > localTime).map(({ slot }) => slot);

export const findPassedMainSlots = (localTime: string): MealSlot[] =>
  mainSlotStarts
    .filter(({ slot, startsAt }) => startsAt <= localTime && slot !== computeMealSlot(localTime))
    .map(({ slot }) => slot);
