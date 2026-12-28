export const retryDays = {
  unknownShop: 30,
  unverifiedSite: 30,
  refusedByRobots: 30,
  failed: (consecutiveCount: number): number => Math.min(2 ** (consecutiveCount - 1), 30),
  unpublished: (consecutiveCount: number): number => [1, 30, 60, 120][consecutiveCount - 1] ?? 180,
};
