import { beforeEach, describe, expect, test } from "vitest";
import { type Domain, parseDomain } from "../parse-domain";
import { parseOfficialUrl } from "./index";

describe("公式のサイトの URL", () => {
  let domains: Domain[];
  beforeEach(() => {
    domains = ["group.example", "files.other.example"].flatMap((text) => parseDomain(text) ?? []);
  });

  test("公式のドメインとサブドメインの https を受け、断片を落とすこと", () => {
    const urls = ["https://group.example/menu#top", "https://CDN.group.example/a.pdf?v=1"];
    expect(urls.map((url) => parseOfficialUrl(url, { domains }))).toEqual([
      "https://group.example/menu",
      "https://cdn.group.example/a.pdf?v=1",
    ]);
  });

  test("公式でないホスト、https でないもの、ポートや利用者の名前の付いたものを断ること", () => {
    const urls = [
      "https://evil-group.example/",
      "https://group.example.evil.example/",
      "https://other.example/",
      "http://group.example/",
      "https://group.example:8443/",
      "https://user@group.example/",
      "https://group.example@evil.example/",
      "/menu",
      "file:///etc/passwd",
    ];
    expect(urls.filter((url) => parseOfficialUrl(url, { domains }) !== undefined)).toEqual([]);
  });

  test("転送の先を、今の URL から読むこと", () => {
    const base = parseOfficialUrl("https://group.example/a/", { domains });
    const urls = ["../b", "//cdn.group.example/c", "//evil.example/", "http://group.example/"];
    expect(urls.map((url) => base && parseOfficialUrl(url, { base, domains }))).toEqual([
      "https://group.example/b",
      "https://cdn.group.example/c",
      undefined,
      undefined,
    ]);
  });
});
