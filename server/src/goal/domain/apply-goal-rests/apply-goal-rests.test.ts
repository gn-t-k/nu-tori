import { describe, expect, test } from "vitest";
import { applyGoalRests } from "./index";

const rest = { startedOn: "2026-10-12", resumesOn: "2026-10-26" };

describe("休みを当てた期限", () => {
  test.for([
    { name: "休みが無いとき", rests: [], deadlineOn: "2026-12-31" },
    { name: "14日休んだとき", rests: [rest], deadlineOn: "2027-01-14" },
    {
      name: "始めた日に終えた休みと、7日の休みがあるとき",
      rests: [
        { startedOn: "2026-10-12", resumesOn: "2026-10-12" },
        { startedOn: "2026-10-12", resumesOn: "2026-10-19" },
      ],
      deadlineOn: "2027-01-07",
    },
  ])("$name、休んだ日数だけ延びること", ({ rests, deadlineOn }) => {
    expect(applyGoalRests({ decidedDeadlineOn: "2026-12-31", rests, endedOn: undefined })).toEqual({
      deadlineOn,
      rests,
    });
  });

  test.for([
    {
      name: "休みの途中で目標を替えたとき、替えた日まで",
      endedOn: "2026-10-15",
      resumesOn: "2026-10-15",
      deadlineOn: "2027-01-03",
    },
    {
      name: "休みが終わったあとに目標を替えたとき、休みの終わりまで",
      endedOn: "2026-11-01",
      resumesOn: "2026-10-26",
      deadlineOn: "2027-01-14",
    },
    {
      name: "時差で、休みを始めた日より前の日に目標を替えたとき、0日",
      endedOn: "2026-10-11",
      resumesOn: "2026-10-12",
      deadlineOn: "2026-12-31",
    },
  ])("$nameの休みにすること", ({ endedOn, resumesOn, deadlineOn }) => {
    expect(applyGoalRests({ decidedDeadlineOn: "2026-12-31", rests: [rest], endedOn })).toEqual({
      deadlineOn,
      rests: [{ ...rest, resumesOn }],
    });
  });
});
