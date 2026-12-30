import { acceptedTimestampRange } from "../../domain/accepted-timestamp-range";

export const isAcceptableTimestamp = (timestamp: Date): boolean =>
  acceptedTimestampRange.minimum <= timestamp.getTime() &&
  timestamp.getTime() <= acceptedTimestampRange.maximum;
