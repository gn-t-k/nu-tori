import { describe, expect, test } from "vitest";
import { applyGoalRests } from "./index";

const decidedDeadlineOn = "2026-12-31";
const rest = { startedOn: "2026-10-12", resumesOn: "2026-10-26" };
const closedRestOn = (endedOn: string) =>
  applyGoalRests({ decidedDeadlineOn, rests: [rest], endedOn });

describe("休みを当てた期限", () => {
  test("休みが無ければ、決めた期限のままにすること", () => {
    expect(applyGoalRests({ decidedDeadlineOn, rests: [], endedOn: undefined })).toEqual({
      deadlineOn: "2026-12-31",
      rests: [],
    });
  });

  test("14日休めば、14日延びること", () => {
    expect(applyGoalRests({ decidedDeadlineOn, rests: [rest], endedOn: undefined })).toEqual({
      deadlineOn: "2027-01-14",
      rests: [rest],
    });
  });

  test("始めた日に終えた休みと7日の休みがあれば、7日だけ延びること", () => {
    const rests = [
      { startedOn: "2026-10-12", resumesOn: "2026-10-12" },
      { startedOn: "2026-10-12", resumesOn: "2026-10-19" },
    ];
    expect(applyGoalRests({ decidedDeadlineOn, rests, endedOn: undefined }).deadlineOn).toBe(
      "2027-01-07",
    );
  });

  test("休みの途中で目標を替えたら、替えた日までの休みにすること", () => {
    expect(closedRestOn("2026-10-15")).toEqual({
      deadlineOn: "2027-01-03",
      rests: [{ startedOn: "2026-10-12", resumesOn: "2026-10-15" }],
    });
  });

  test("休みが終わったあとに目標を替えたら、休みをそのままにすること", () => {
    expect(closedRestOn("2026-11-01")).toEqual({ deadlineOn: "2027-01-14", rests: [rest] });
  });

  test("時差で、休みを始めた日より前の日に目標を替えたら、0日の休みにすること", () => {
    expect(closedRestOn("2026-10-11")).toEqual({
      deadlineOn: "2026-12-31",
      rests: [{ startedOn: "2026-10-12", resumesOn: "2026-10-12" }],
    });
  });
});
