export const dropRetriableInterruptions = <Attempt>(
  newestFirst: readonly Attempt[],
  isInterrupted: (attempt: Attempt | undefined) => boolean,
): Attempt[] =>
  newestFirst.filter(
    (attempt, index) => !isInterrupted(attempt) || isInterrupted(newestFirst[index + 1]),
  );
