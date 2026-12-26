const firstVersion = [1, 4, 0] as const;

export const canShowMealFeedback = (appVersion: string): boolean => {
  if (!/^\d+(\.\d+){0,2}$/.test(appVersion)) {
    return false;
  }
  const version = appVersion.split(".").map(Number);
  const difference = firstVersion
    .map((part, index) => (version[index] ?? 0) - part)
    .find((partDifference) => partDifference !== 0);
  return difference === undefined || difference > 0;
};
