import { describe, expect, test } from "vitest";
import { isAppVersionAtLeast } from "./is-app-version-at-least";

describe("アプリの版が、決めた版より前でないか", () => {
  test("決めた版とその後の版を、数で比べて選ぶこと", () => {
    expect(["1.4.0", "1.4", "1.4.1", "1.10.0", "2.0.0"].filter(isAtLeast140)).toEqual([
      "1.4.0",
      "1.4",
      "1.4.1",
      "1.10.0",
      "2.0.0",
    ]);
  });

  test("前の版と、読めない版は選ばないこと", () => {
    expect(["1.3.9", "1.3", "0", "", "1.4.0-beta", "1.4.0.1"].filter(isAtLeast140)).toEqual([]);
  });
});

const isAtLeast140 = (appVersion: string) => isAppVersionAtLeast(appVersion, [1, 4, 0]);
