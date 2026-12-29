export const computeRunningSince = (now: Date): Date =>
  new Date(now.getTime() - runningTimeLimitMs);

const runningTimeLimitMs = 10 * 60 * 1000;
