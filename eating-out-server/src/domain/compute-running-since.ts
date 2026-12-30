export const computeRunningSince = (now: Date, minutes = 10): Date =>
  new Date(now.getTime() - minutes * 60 * 1000);
