import { describe, expect, test } from "vitest";
import testCases from "../../../../../shared/daily-guide-band.test-cases.json";
import { judgeAgainstGuide } from "./index";

describe("その日の量と1日の目安を比べる", () => {
  test.for(testCases)("$name とき、$expected を返すこと", ({ eaten, guide, expected }) => {
    expect(judgeAgainstGuide({ eaten, guide })).toEqual(expected);
  });
});
