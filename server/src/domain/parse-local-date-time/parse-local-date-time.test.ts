import { describe, expect, test } from "vitest";
import { parseLocalDateTime } from "./parse-local-date-time";

describe("現地の日時を時刻にする", () => {
  test("タイムゾーンの時差を引いた時刻にすること", () => {
    expect(parseLocalDateTime("2026-12-30T08:15", "Asia/Tokyo")).toEqual(
      new Date("2026-12-29T23:15:00Z"),
    );
  });

  test("夏時間が始まる日の、始まる前とあとで、それぞれの時差を使うこと", () => {
    expect(parseLocalDateTime("2026-03-08T01:30", "America/New_York")).toEqual(
      new Date("2026-03-08T06:30:00Z"),
    );
    expect(parseLocalDateTime("2026-03-08T03:30", "America/New_York")).toEqual(
      new Date("2026-03-08T07:30:00Z"),
    );
  });

  test("時差の付いた日時、日付だけ、無い日時を受けないこと", () => {
    expect([
      parseLocalDateTime("2026-12-30T08:15+09:00", "Asia/Tokyo"),
      parseLocalDateTime("2026-12-30T08:15:00Z", "Asia/Tokyo"),
      parseLocalDateTime("2026-12-30", "Asia/Tokyo"),
      parseLocalDateTime("2026-02-30T08:15", "Asia/Tokyo"),
      parseLocalDateTime("2026-12-30T24:00", "Asia/Tokyo"),
    ]).toEqual([undefined, undefined, undefined, undefined, undefined]);
  });
});
