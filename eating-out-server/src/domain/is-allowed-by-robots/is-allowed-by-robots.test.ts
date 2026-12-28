import { describe, expect, test } from "vitest";
import { parseDomain } from "../parse-domain";
import { parseOfficialUrl } from "../parse-official-url";
import { isAllowedByRobots } from "./index";

describe("robots.txt の読み方", () => {
  test("nu-tori の名指しがあれば、全員向けより先に見ること", () => {
    const robots = "User-agent: *\nDisallow: /\n\nUser-agent: Nu-Tori/1.0\nDisallow: /private/";
    expect([isAllowed(robots, "/menu"), isAllowed(robots, "/private/a")]).toEqual([true, false]);
  });

  test("名指しで断られていたら、全員に許されていても取らないこと", () => {
    const robots = "User-agent: nu-tori\nDisallow: /\n\nUser-agent: *\nAllow: /";
    expect(isAllowed(robots, "/menu")).toBe(false);
  });

  test("名前の一部が同じだけのほかのロボットの決まりを使わないこと", () => {
    const robots = "User-agent: nu-tori-other\nDisallow: /\nUser-agent: nu\nDisallow: /";
    expect(isAllowed(robots, "/menu")).toBe(true);
  });

  test("続けて並べた名前には同じ決まりがかかり、分かれた同じ名前のまとまりは合わせること", () => {
    const robots =
      "User-agent: other\nCrawl-delay: 5\nUser-agent: nu-tori\n\nDisallow: /a\nUser-agent: x\nDisallow: /c\nUser-agent: nu-tori\nDisallow: /b";
    expect(["/a", "/b", "/c"].map((path) => isAllowed(robots, path))).toEqual([false, false, true]);
  });

  test("長く当たる決まりが勝ち、同じ長さなら許すほうが勝つこと", () => {
    const robots =
      "User-agent: *\nDisallow: /menu\nAllow: /menu/nutrition\nDisallow: /b\nAllow: /b";
    expect(["/menu/x", "/menu/nutrition.pdf", "/b"].map((path) => isAllowed(robots, path))).toEqual(
      [false, true, true],
    );
  });

  test("* と $ と、問い合わせの文字を見ること", () => {
    const robots = "User-agent: *\nDisallow: /*.pdf$\nDisallow: /*?page=";
    const paths = ["/a/menu.pdf", "/a/menu.pdf?v=1", "/a.pdf/b.pdf", "/list?page=2", "/menu"];
    expect(paths.map((path) => isAllowed(robots, path))).toEqual([false, true, false, false, true]);
  });

  test("日本語の経路を、符号の書き方が違っても当てること", () => {
    const robots = "User-agent: *\nDisallow: /栄養\nDisallow: /%7emenu";
    expect(["/%e6%a0%84%e9%a4%8a/a", "/~menu"].map((path) => isAllowed(robots, path))).toEqual([
      false,
      false,
    ]);
  });

  test("空の Disallow、注釈、決まりの無い文を、断りと読まないこと", () => {
    const texts = [
      "User-agent: *\nDisallow:",
      "User-agent: * # だれでも\nDisallow: # /menu",
      "<!doctype html><p>ページがありません</p>",
      "Disallow: /",
      "",
    ];
    expect(texts.filter((robots) => !isAllowed(robots, "/menu"))).toEqual([]);
  });

  test("空白だけの長い行があっても、止まらずに読むこと", () => {
    const robots = `User-agent: *\n${" ".repeat(500 * 1024)}\nDisallow: /menu`;
    expect(isAllowed(robots, "/menu")).toBe(false);
  });

  test("値の中のコロンを残すこと", () => {
    expect(isAllowed("User-agent: *\nDisallow : /a:b", "/a:b")).toBe(false);
  });

  test("BOM と CRLF のある文も読むこと", () => {
    expect(isAllowed("\uFEFFUser-agent: *\r\nDisallow: /menu\r\n", "/menu")).toBe(false);
  });
});

const isAllowed = (robotsText: string, path: string): boolean => {
  const domain = parseDomain("group.example");
  const url = domain && parseOfficialUrl(`https://group.example${path}`, { domains: [domain] });
  if (url === undefined) throw new Error("公式の URL でない");
  return isAllowedByRobots({ robotsText, agent: "nu-tori", url });
};
