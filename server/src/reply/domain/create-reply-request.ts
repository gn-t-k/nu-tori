import { computeCalendarDayInTimeZone } from "../../domain/compute-calendar-day-in-time-zone";
import { generateRecordId } from "../../domain/record-id";
import type { SentText } from "../../sent-text/domain/sent-text";
import type { ReplyRequest } from "./reply-request";

export const createReplyRequest = (
  sentText: Pick<SentText, "id" | "timeZone">,
  requestedAt: Date,
  latestTimeZone: string | undefined,
  trigger: ReplyRequest["trigger"],
): ReplyRequest => ({
  id: generateRecordId(),
  sentTextId: sentText.id,
  countedOn: computeCalendarDayInTimeZone(requestedAt, latestTimeZone ?? sentText.timeZone),
  trigger,
});
