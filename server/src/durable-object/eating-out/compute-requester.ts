import { computeCalendarDayInTimeZone } from "../../domain/compute-calendar-day-in-time-zone";
import { computeSha256Hex } from "../../domain/compute-sha256-hex";

// 外食サーバーが1人あたりの1日の上限を数えるための符号。アカウント ID を知らなければ誰かは分からず、日ごとに変わる。
// 上限は日本の日付で数えるので、同じ区切りで変える
export const computeRequester = (accountId: string, now: Date): Promise<string> =>
  computeSha256Hex(`eating-out:${accountId}:${computeCalendarDayInTimeZone(now, "Asia/Tokyo")}`);
