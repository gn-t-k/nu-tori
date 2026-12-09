export const withoutSubscriptionStatusChanges = <TChange extends { kind: string }>(
  changes: readonly TChange[],
): TChange[] => changes.filter(({ kind }) => kind !== "subscription_status");
