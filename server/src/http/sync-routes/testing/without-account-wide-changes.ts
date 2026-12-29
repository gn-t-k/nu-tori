export const withoutAccountWideChanges = <TChange extends { kind: string }>(
  changes: readonly TChange[],
): TChange[] => changes.filter(({ kind }) => !accountWideKinds.includes(kind));

const accountWideKinds: readonly string[] = [
  "subscription_status",
  "usual_dishes",
  "usual_dishes_absence",
  "usual_meal_times",
  "usual_meal_times_absence",
];
