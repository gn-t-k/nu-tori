export const evidences = ["developer", "model"] as const;
export type Evidence = (typeof evidences)[number];
