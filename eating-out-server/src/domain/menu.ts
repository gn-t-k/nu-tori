import type { Nutrition } from "./search-answer";

export type MenuSize = Nutrition & { size: string | null };
export type MenuItem = { name: string; section: string | null; sizes: MenuSize[] };

export const maximumNameLength = 80;
export const maximumSizeLength = 20;
export const maximumNutrientLength = 20;

export type Menu = {
  items: MenuItem[];
  rejectedSizes: { name: string; size: string | null }[];
};
