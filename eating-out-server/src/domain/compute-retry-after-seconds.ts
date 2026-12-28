export const computeRetryAfterSeconds = (
  { days, failedAt }: { days: number; failedAt: Date },
  now: Date,
): number => {
  const elapsedSeconds = (now.getTime() - failedAt.getTime()) / 1000;
  return Math.max(0, Math.ceil(days * 86_400 - elapsedSeconds));
};
