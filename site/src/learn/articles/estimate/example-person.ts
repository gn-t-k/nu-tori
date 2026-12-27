const heightCentimeters = 172;
const ageYears = 30;
const startingWeightKg = 78;
const kcalPerKg = 7700;
const daysBetweenWeekCenters = 14;
const averageIntakeKcal = 2000;

const dailyWeightsKg = [
  [78.3, 77.8, 78.1, 78.4, 77.7, 78.0, 77.7],
  [77.6, 78.0, 77.9, 77.4, 77.7, 77.9, 77.4],
  [77.6, 77.1, 77.7, 77.5, 77.2, 77.1, 77.6],
] as const;

const averageOf = (values: readonly number[]) =>
  values.reduce((sum, value) => sum + value, 0) / values.length;

const [firstWeek, , thirdWeek] = dailyWeightsKg;
const firstWeekAverageKg = averageOf(firstWeek);
const thirdWeekAverageKg = averageOf(thirdWeek);
const weightLossKg = firstWeekAverageKg - thirdWeekAverageKg;

const restingKcal = 10 * startingWeightKg + 6.25 * heightCentimeters - 5 * ageYears + 5;
const fromBodyKcal = (weightLossKg * kcalPerKg) / daysBetweenWeekCenters;

export const examplePerson = {
  restingKcal,
  leastActive: { factor: 1.4, kcal: restingKcal * 1.4 },
  lightlyActive: { factor: 1.69, kcal: restingKcal * 1.69 },
  dailyWeightsKg,
  firstWeekAverageKg,
  thirdWeekAverageKg,
  weightLossKg,
  averageIntakeKcal,
  fromBodyKcal,
  expenditureKcal: averageIntakeKcal + fromBodyKcal,
};
