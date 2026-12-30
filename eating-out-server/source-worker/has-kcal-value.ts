export const hasKcalValue = (text: string): boolean => /\d\s*kcal/iu.test(text.normalize("NFKC"));
