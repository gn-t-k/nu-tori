// アカウントに1つで、ほかの記録の書き込みについて届く種類（サブスクリプションの状態、いつもの料理）の変更を除く
export const withoutAccountWideChanges = <TChange extends { kind: string }>(
  changes: readonly TChange[],
): TChange[] =>
  changes.filter(({ kind }) => kind !== "subscription_status" && !kind.startsWith("usual_dishes"));
