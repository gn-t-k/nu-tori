import { computeDayOfWeek } from "../../domain/compute-day-of-week";
import { computeUtcOffsetSeconds } from "../../domain/compute-utc-offset-seconds";
import { formatLocalDateTime } from "../../domain/format-local-date-time";
import type { SentText } from "../../sent-text/domain/sent-text";
import type { WrittenMealsRequest } from "./estimation-provider";

export const toWrittenMealsRequest = (
  sentText: Pick<SentText, "body" | "sentAt" | "timeZone">,
  personalNotes: readonly string[],
): WrittenMealsRequest => {
  const localDateTime = formatLocalDateTime(
    sentText.sentAt,
    computeUtcOffsetSeconds(sentText.sentAt, sentText.timeZone),
  );
  return {
    body: sentText.body,
    sentAt: {
      localDateTime,
      dayOfWeek: computeDayOfWeek(localDateTime.slice(0, "YYYY-MM-DD".length)),
    },
    personalNotes,
  };
};
