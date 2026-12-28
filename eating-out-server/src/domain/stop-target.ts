export type StopTarget =
  | { scope: "service" }
  | { scope: "domain"; domain: string }
  | { scope: "shop"; shop: string };

export const stopReasons = ["requested", "robots", "fake", "operator"] as const;
export type StopReason = (typeof stopReasons)[number];

// affectedShops は、当たった登録済みの店の正式な名前。null は、値のデータベースを読めなかったこと
export type StopPreview = { affectedShops: string[] | null };
export type StopChange = StopPreview & { changed: boolean };
