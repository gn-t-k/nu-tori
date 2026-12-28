export const rowRejectionReasons = [
  "unsafe_text",
  "conflicting_values",
  "numbers_not_on_line",
  "name_not_on_line",
  "size_not_on_line",
  "size_omitted",
  "line_of_another_item",
  "macronutrients_partly_omitted",
  "macronutrients_omitted",
  "energy_not_labeled",
] as const;
export type RowRejectionReason = (typeof rowRejectionReasons)[number];
