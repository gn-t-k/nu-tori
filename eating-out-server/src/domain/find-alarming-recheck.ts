export type FinishedRecheck = { checkId: number; isFailure: boolean };

export const findAlarmingRecheck = (
  oldestFirst: readonly FinishedRecheck[],
): FinishedRecheck | undefined =>
  oldestFirst.find(({ isFailure }, index) => {
    const finished = oldestFirst.slice(0, index + 1);
    const failureCount = finished.filter((recheck) => recheck.isFailure).length;
    return isFailure && finished.length >= minimumCount && failureCount * 2 >= finished.length;
  });

const minimumCount = 5;
