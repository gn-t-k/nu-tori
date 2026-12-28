export type StopTarget =
  | { scope: "service" }
  | { scope: "domain"; domain: string }
  | { scope: "shop"; shop: string };

export const stopReasons = ["requested", "robots", "fake", "operator"] as const;
export type StopReason = (typeof stopReasons)[number];

export type StopPreview = { affectedShops: string[] | null };
export type StopChange = StopPreview & { changed: boolean };
