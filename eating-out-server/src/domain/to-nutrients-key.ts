import type { MenuRow } from "./menu-row";

export const toNutrientsKey = ({ kcal, protein, fat, carbohydrate, salt }: MenuRow): string =>
  JSON.stringify([kcal, protein, fat, carbohydrate, salt]);
