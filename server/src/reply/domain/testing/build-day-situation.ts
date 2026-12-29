import type { ReplyContextDaySituation } from "../reply-context";

export const buildDaySituation = (
  overrides: Partial<ReplyContextDaySituation> = {},
): ReplyContextDaySituation => ({
  unrecordedSlots: [],
  dayTotal: undefined,
  guide: undefined,
  upcoming: { slots: [], energy: undefined, usualDishes: [] },
  ...overrides,
});
