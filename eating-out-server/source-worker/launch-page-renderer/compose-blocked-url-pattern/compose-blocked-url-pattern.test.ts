import { describe, expect, test } from "vitest";
import { composeBlockedUrlPattern } from "./index";

describe("ブラウザで止める通信先", () => {
  test("止めたドメインは、下の名前も、標準でないポートも止め、ほかのドメインは止めないこと", () => {
    const pattern = new URLPattern(composeBlockedUrlPattern("stopped.example"));
    expect(
      [
        "https://stopped.example/a",
        "https://api.stopped.example/a?b=c",
        "https://stopped.example:8443/a",
        "http://api.stopped.example:8080/",
        "https://not-stopped.example/a",
      ].filter((url) => !pattern.test(url)),
    ).toEqual(["https://not-stopped.example/a"]);
  });
});
