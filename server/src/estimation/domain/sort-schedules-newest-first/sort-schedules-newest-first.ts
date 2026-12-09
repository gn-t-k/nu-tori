export const sortSchedulesNewestFirst = <Schedule extends { dueAt: Date; progress: string }>(
  schedules: readonly Schedule[],
): Schedule[] =>
  schedules.toSorted(
    (a, b) =>
      b.dueAt.getTime() - a.dueAt.getTime() || Number(isSetAside(a)) - Number(isSetAside(b)),
  );

const isSetAside = ({ progress }: { progress: string }): boolean =>
  progress === "deferred" || progress === "held";
