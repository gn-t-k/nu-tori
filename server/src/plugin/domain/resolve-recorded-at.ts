import { R } from "@praha/byethrow";
import { computeCalendarDayInTimeZone } from "../../domain/compute-calendar-day-in-time-zone";
import { computeUtcOffsetSeconds } from "../../domain/compute-utc-offset-seconds";
import { formatLocalDateTime } from "../../domain/format-local-date-time";
import { parseLocalDateTime } from "../../domain/parse-local-date-time";
import { isAcceptableTimestamp } from "./is-acceptable-timestamp";

export type RecordedAt = { instant: Date; idSeed: string };

export type RecordedAtProblem = { type: "unacceptable" } | { type: "in_future"; localNow: string };

// 省いた日時は、やり直しで変わる今の時刻でなく、今日の日付を ID の種にする。日付を入れないと、相手の AI が毎日同じ requestId で同じ食事を送ったとき、2日目から黙って記録されない。日付をまたいだやり直しは2つ目の記録になるが、返事に見え、消せる
export const resolveRecordedAt = (
  localDateTime: string | undefined,
  { now, timeZone }: { now: Date; timeZone: string },
): R.Result<RecordedAt, RecordedAtProblem> => {
  if (localDateTime === undefined) {
    return R.succeed({ instant: now, idSeed: computeCalendarDayInTimeZone(now, timeZone) });
  }
  const instant = parseLocalDateTime(localDateTime, timeZone);
  if (instant === undefined || !isAcceptableTimestamp(instant)) {
    return R.fail({ type: "unacceptable" });
  }
  return instant.getTime() - now.getTime() > clockSkewAllowanceMilliseconds
    ? R.fail({
        type: "in_future",
        localNow: formatLocalDateTime(now, computeUtcOffsetSeconds(now, timeZone)),
      })
    : R.succeed({ instant, idSeed: localDateTime });
};

const clockSkewAllowanceMilliseconds = 10 * 60 * 1000;
