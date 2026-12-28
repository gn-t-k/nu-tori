export const isAppVersionAtLeast = (
  appVersion: string,
  minimum: readonly [number, number, number],
): boolean => {
  if (!/^\d+(\.\d+){0,2}$/.test(appVersion)) {
    return false;
  }
  const version = appVersion.split(".").map(Number);
  const difference = minimum
    .map((part, index) => (version[index] ?? 0) - part)
    .find((partDifference) => partDifference !== 0);
  return difference === undefined || difference > 0;
};
