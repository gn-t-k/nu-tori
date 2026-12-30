export const requesterStartKinds = ["search", "lookup"] as const;
type RequesterStartKind = (typeof requesterStartKinds)[number];

export type RequesterStart = { requester: string | undefined; kind: RequesterStartKind };

export const requesterLimits: Record<RequesterStartKind, number> = { search: 3, lookup: 30 };
