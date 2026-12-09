import acceptedRanges from "../../../../shared/accepted-ranges.json";

export type AcceptedRange = keyof typeof acceptedRanges;

export const isWithinAcceptedRange = (range: AcceptedRange, value: number): boolean => {
  const { minimum, exclusiveMinimum, maximum }: Bounds = acceptedRanges[range];
  return (
    (minimum === undefined || minimum <= value) &&
    (exclusiveMinimum === undefined || exclusiveMinimum < value) &&
    (maximum === undefined || value <= maximum)
  );
};

type Bounds = { maximum?: number } & (
  | { minimum?: number; exclusiveMinimum?: never }
  | { minimum?: never; exclusiveMinimum?: number }
);
