import { computeCalendarDayInTimeZone } from "../../domain/compute-calendar-day-in-time-zone";
import { findLatestValidTimeZone } from "../../domain/find-latest-valid-time-zone";
import type { LatestTimeZoneStore } from "../../domain/latest-time-zone-store";
import { generateRecordId } from "../../domain/record-id";
import type { SentText } from "../../sent-text/domain/sent-text";
import type { ReplyRequest } from "./reply-request";

export const createReplyRequest = (
  sentText: Pick<SentText, "id" | "timeZone">,
  requestedAt: Date,
  latestTimeZone: LatestTimeZoneStore,
  trigger: ReplyRequest["trigger"],
): ReplyRequest => ({
  id: generateRecordId(),
  sentTextId: sentText.id,
  countedOn: computeCalendarDayInTimeZone(
    requestedAt,
    findLatestValidTimeZone(latestTimeZone) ?? sentText.timeZone,
  ),
  trigger,
});
