import { describe, expect, test } from "vitest";
import { parseDomain } from "../parse-domain";
import { isSharedDomain } from "./index";

describe("1つの店のものと見なせないドメイン", () => {
  test("会社の種類だけのドメインを断り、その下の店のドメインを受けること", () => {
    expect(judge(["co.jp", "ne.jp", "sample.co.jp", "www.sample.co.jp", "co-sample.jp"])).toEqual([
      true,
      true,
      false,
      false,
      false,
    ]);
  });

  test("だれでもサブドメインを作れる所は、広いほうの親だけを断ること", () => {
    expect(
      judge(["jimdofree.com", "www.jimdofree.com", "sample.jimdofree.com", "sample.web.fc2.com"]),
    ).toEqual([true, true, false, false]);
  });

  test("だれでも同じドメインの下にページを作れる所は、サブドメインも断り、似た名前は受けること", () => {
    expect(
      judge(["instagram.com", "www.instagram.com", "sites.google.com", "sample-x.com"]),
    ).toEqual([true, true, true, false]);
  });
});

const judge = (texts: readonly string[]): (boolean | undefined)[] =>
  texts.map((text) => {
    const domain = parseDomain(text);
    return domain && isSharedDomain(domain);
  });
