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
  "section_not_in_table",
  "nutrient_not_in_table",
] as const;
export type RowRejectionReason = "unsafe_text" | (typeof reasonsOfRememberedRows)[number];
