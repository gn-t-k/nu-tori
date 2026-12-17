export const appText = {
  number: (value: number) => Math.round(value).toLocaleString("en-US"),
  kcal: (kcal: number) => `${appText.number(kcal)} kcal`,
  grams: (grams: number) => `${appText.number(grams)} g`,
};
