export const pluginScopes = {
  // 食事と体重の記録を読む・書く
  records: "records",
  // これがあるときだけ refresh token を出す
  offlineAccess: "offline_access",
} as const;
