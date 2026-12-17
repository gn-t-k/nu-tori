export const computeNextAttemptAt = (
  attempts: readonly { attemptedAt: Date; ended: unknown }[],
  timeLimitMs: number,
): Date => {
  const last = attempts.at(-1);
  if (last === undefined) {
    throw new Error("試みの無い出来事は無い（始めることと最初の試みは同じトランザクションで書く）");
  }
  const waitMs = 15_000 * 2 ** (attempts.length - 1);
  return new Date(
    last.attemptedAt.getTime() + (last.ended === undefined ? timeLimitMs : 0) + waitMs,
  );
};
