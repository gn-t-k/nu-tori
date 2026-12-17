export const computeMacronutrientGuides = ({
  energyKcal,
  targetWeightKg,
}: {
  energyKcal: number;
  targetWeightKg: number;
}): { proteinG: number; fatG: number; carbohydrateG: number } => {
  const proteinG = Math.min(
    roundToFiveGrams(1.6 * targetWeightKg),
    Math.floor((energyKcal * 0.35) / kcalPerGram.protein / 5) * 5,
  );
  const fatG = roundToFiveGrams((energyKcal * 0.25) / kcalPerGram.fat);
  const carbohydrateG = roundToFiveGrams(
    (energyKcal - proteinG * kcalPerGram.protein - fatG * kcalPerGram.fat) /
      kcalPerGram.carbohydrate,
  );
  return { proteinG, fatG, carbohydrateG };
};

const roundToFiveGrams = (grams: number): number => Math.round(grams / 5) * 5;

const kcalPerGram = { protein: 4, fat: 9, carbohydrate: 4 };
