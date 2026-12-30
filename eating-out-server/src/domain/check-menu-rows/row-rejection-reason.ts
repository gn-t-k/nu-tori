import type { MenuRow } from "../menu-row";

export const reasonsOfRememberedRows = [
  "conflicting_values",
  "numbers_not_on_line",
  "name_not_on_line",
  "size_not_on_line",
  "size_omitted",
  "line_of_another_item",
  "macronutrients_partly_omitted",
  "macronutrients_omitted",
  "energy_not_labeled",
  "amount_per_100",
  "protein_not_labeled",
  "fat_not_labeled",
  "carbohydrate_not_labeled",
  "salt_not_labeled",
  "section_not_in_table",
  "section_of_another_row",
  "nutrient_not_labeled",
  "unit_different",
  "energy_mismatch",
] as const;

type ReasonOfForgottenRow = "unsafe_text" | "negative_value";

export type RowRejectionReason = ReasonOfForgottenRow | (typeof reasonsOfRememberedRows)[number];

export type JudgedRow = { row: MenuRow; reason: RowRejectionReason | undefined };
