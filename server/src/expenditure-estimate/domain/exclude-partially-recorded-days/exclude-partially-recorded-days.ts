export const excludePartiallyRecordedDays = <TDay extends { kcal: number }>(
  days: readonly TDay[],
): TDay[] => {
  const minimumDaysToExclude = 7;
  if (days.length < minimumDaysToExclude) {
    return [...days];
  }
  const threshold = computeMedian(days.map(({ kcal }) => kcal)) / 2;
  return days.filter(({ kcal }) => threshold <= kcal);
};

const computeMedian = (values: readonly number[]): number => {
  const sorted = values.toSorted((a, b) => a - b);
  const upper = sorted[Math.floor(sorted.length / 2)];
  const lower = sorted[Math.ceil(sorted.length / 2) - 1];
  if (upper === undefined || lower === undefined) {
    throw new Error("中央値を出す値が無い");
  }
  return (lower + upper) / 2;
};
