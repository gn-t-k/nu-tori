import { describe, expect, test } from "vitest";
import { readEnvironment } from "./index";

describe("mode から環境を選ぶ", () => {
  test("指定が無いときと development のとき、開発用を選ぶこと", () => {
    expect(readEnvironment({ mode: undefined })).toBe("development");
    expect(readEnvironment({ mode: "development" })).toBe("development");
  });

  test("production のとき本番を、test のときテストを選ぶこと", () => {
    expect(readEnvironment({ mode: "production" })).toBe("production");
    expect(readEnvironment({ mode: "test" })).toBe("test");
  });

  test("知らない名前のとき、どの環境も選ばずに落ちること", () => {
    expect(() => readEnvironment({ mode: "prod" })).toThrow("知らない mode: prod");
    expect(() => readEnvironment({ mode: "" })).toThrow("知らない mode");
  });
});
