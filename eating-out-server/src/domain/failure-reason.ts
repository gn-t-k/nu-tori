// 店の表を探した・取りに行った結果として記録に残す、失敗の理由
export const failureReasons = [
  "unverified_site",
  "not_published",
  "unreadable",
  "value_rejected",
  "source_error",
] as const;
export type FailureReason = (typeof failureReasons)[number];
