import { beforeEach, describe, expect, type Mock, test, vi } from "vitest";
import type { OpenedPage, PageContent } from "../../../source-worker/opened-page";
import { parseDomain } from "../parse-domain";
import { createSiteExplorer, type SiteExplorer } from "./index";

describe("AI が店のサイトを見て回る道具", () => {
  let requested: string[][];
  let explorer: SiteExplorer;
  let search: Mock<SearchSite>;
  beforeEach(() => {
    search = vi.fn<SearchSite>().mockResolvedValue([
      { text: "偽物", url: "https://evil.example/" },
      { text: "見本の表", url: "https://www.sample.example/found" },
    ]);
    requested = [];
    const domain = parseDomain("sample.example");
    explorer = createSiteExplorer(domain === undefined ? [] : [domain], async (urls) => {
      if (urls.length > 0) requested.push([...urls]);
      return urls.map(openSample);
    });
  });

  test("検索の結果か、開いたページのリンクに無い URL は、開かず、選ばないこと", async () => {
    await explorer.openPage(`${site}/`);
    requested.length = 0;
    expect(await explorer.search("栄養", search)).toBe("見本の表 https://www.sample.example/found");
    expect([
      await explorer.openPage(`${site}/invented`),
      await explorer.openPage("https://evil.example/"),
      await explorer.openPages([`${site}/invented`]),
      explorer.choosePage(`${site}/invented`),
    ]).toEqual([
      expect.stringContaining("失敗"),
      expect.stringContaining("失敗"),
      expect.stringContaining("失敗"),
      expect.stringContaining("失敗"),
    ]);
    expect(requested).toEqual([]);
    expect(await explorer.openPage("https://www.sample.example/found")).toContain("page 2");
  });

  test("検索の結果にだけあった PDF と画像は選ばせず、それへリンクするページを開いたら選べること", async () => {
    await explorer.openPage(`${site}/`);
    search.mockResolvedValue([
      { text: "前の版の表", url: `${site}/old.pdf` },
      { text: "今の版の表", url: `${site}/current.pdf` },
      { text: "表の画像", url: `${site}/old.png` },
    ]);
    await explorer.search("栄養", search);
    const files = [`${site}/old.pdf`, `${site}/current.pdf`, `${site}/old.png`];
    expect(files.map((url) => explorer.choosePage(url))).toEqual(
      files.map(() => expect.stringContaining("まだ開いていない")),
    );
    await explorer.openPages(files);
    expect(files.map((url) => explorer.choosePage(url))).toEqual(
      files.map(() =>
        expect.stringMatching(
          /別の書き方の URL であるなら、そちらを選ぶ.*それへリンクするページを開いてから選ぶ/u,
        ),
      ),
    );
    await explorer.openPage(`${site}/list/values`);
    expect(explorer.choosePage(`${site}/current.pdf`)).toBe("選んだページは 1 件");
    expect(explorer.choosePage(`${site}/old.pdf`)).toContain("失敗");
    expect(explorer.finish("chosen")).not.toContain("old.pdf");
    expect(explorer.readFinding()).toMatchObject({ pageUrls: [`${site}/current.pdf`] });
  });

  test("検索の結果にだけあった HTML のページは、開いてからなら選べること", async () => {
    await explorer.openPage(`${site}/`);
    await explorer.search("栄養", search);
    const found = "https://www.sample.example/found";
    expect(explorer.choosePage(found)).toContain("まだ開いていない");
    await explorer.openPage(found);
    expect(explorer.choosePage(found)).toBe("選んだページは 1 件");
  });

  test("検索は、ページを開いてみたあとに、2回までしかさせないこと", async () => {
    expect(await explorer.search("栄養", search)).toContain("失敗");
    expect(search).not.toHaveBeenCalled();
    await explorer.openPage(`${site}/`);
    await explorer.search("栄養", search);
    await explorer.search("カロリー", search);
    expect(await explorer.search("アレルギー", search)).toContain("失敗");
    expect(search.mock.calls).toEqual([["栄養"], ["カロリー"]]);
  });

  test("1品ごとのページをまとめて選び、選んだ一覧の指紋も残すこと", async () => {
    await explorer.openPage(`${site}/`);
    await explorer.openPages([`${site}/list/rice`, `${site}/list/noodle`]);
    expect(explorer.chooseLinks([2, 3], "/item/")).toContain("3 件足した");
    explorer.finish("chosen");
    expect(explorer.readFinding()).toEqual({
      result: "chosen",
      pageUrls: [`${site}/item/1`, `${site}/item/2`, `${site}/item/3`],
      listPages: [
        { url: `${site}/list/rice`, contentHash: `hash of ${site}/list/rice` },
        { url: `${site}/list/noodle`, contentHash: `hash of ${site}/list/noodle` },
      ],
    });
  });

  test("選んだ一覧は、選んだページへのリンクが多い順に、同じ数なら先に選んだ順に並べること", async () => {
    await explorer.openPage(`${site}/`);
    await explorer.openPages([`${site}/list/noodle`, `${site}/list/drink`, `${site}/list/rice`]);
    explorer.chooseLinks([2, 3, 4], "/item/");
    expect(explorer.readFinding()).toMatchObject({
      listPages: [
        { url: `${site}/list/rice` },
        { url: `${site}/list/noodle` },
        { url: `${site}/list/drink` },
      ],
    });
  });

  test("公式の外の PDF は、公式のページからのリンクなら選べ、リンクのあったページの指紋を残すこと", async () => {
    await explorer.openPage(`${site}/`);
    explorer.choosePage("https://files.example/menu.pdf");
    expect(explorer.finish("chosen")).toBe("終わり");
    expect(explorer.readFinding()).toEqual({
      result: "chosen",
      pageUrls: ["https://files.example/menu.pdf"],
      listPages: [{ url: `${site}/`, contentHash: `hash of ${site}/` }],
    });
  });

  test("公式の外へのリンクは、まとめて選ぶときには選ばないこと", async () => {
    await explorer.openPage(`${site}/`);
    expect(explorer.chooseLinks([1], "/")).toContain("選んだページは 7 件");
    expect(explorer.readFinding()).not.toMatchObject({
      pageUrls: expect.arrayContaining(["https://files.example/menu.pdf"]),
    });
  });

  test("選べるのは400ページまでであること", async () => {
    await explorer.openPage(`${site}/`);
    await explorer.openPage(`${site}/many`);
    expect(explorer.chooseLinks([2], "/many/")).toContain("選んだページは 400 件");
  });

  test("値のある選んでいないページと、同じ形の残りのリンクを、合わせて1度だけ知らせ、足さずに終えること", async () => {
    await explorer.openPage(`${site}/`);
    await explorer.openPages([`${site}/list/rice`, `${site}/list/values`]);
    explorer.chooseLinks([2], "/item/");
    const refusal = explorer.finish("chosen");
    expect(refusal).toContain(`${site}/list/noodle`);
    expect(refusal).toContain(`${site}/list/values`);
    expect(explorer.isFinished()).toBe(false);
    expect(explorer.finish("chosen")).toBe("終わり");
    expect(explorer.isFinished()).toBe(true);
    expect(explorer.readFinding()).toMatchObject({
      pageUrls: [`${site}/item/1`, `${site}/item/2`],
    });
  });

  test("行とリンクは、| で並べた語のどれかを、大文字と小文字を分けずに含むものを返すこと", async () => {
    await explorer.openPage(`${site}/`);
    expect(explorer.findLines(1, "無い語 | 案内")).toBe("1: 見本の案内");
    expect(explorer.findLines(1, "(見+)+$")).toBe("無い");
    expect(explorer.listLinks(1, "RICE|麺")).toBe(
      `ごはん ${site}/list/rice\n麺 ${site}/list/noodle`,
    );
    expect(explorer.listLinks(1, "品書き")).toBe(
      `ほかの店 ${site}/${encodeURIComponent("品書き")}`,
    );
    expect(explorer.chooseLinks([1], " | ")).toContain("失敗");
  });

  test("何も選ばずに選び終えたことにさせないこと", () => {
    expect(explorer.finish("chosen")).toContain("失敗");
    expect(explorer.readFinding()).toBeUndefined();
    explorer.finish("not_published");
    expect(explorer.readFinding()).toEqual({ result: "not_published" });
  });

  test("同じページは取り直さず、開いていない番号と、開けなかった理由は、文で返すこと", async () => {
    await explorer.openPage(`${site}/`);
    await explorer.openPage(`${site}/#top`);
    expect(requested).toEqual([[`${site}/`]]);
    expect(explorer.listLinks(9, "")).toContain("失敗");
    expect(await explorer.openPage(`${site}/gone`)).toContain("source_error");
  });
});

type SearchSite = Parameters<SiteExplorer["search"]>[1];

const site = "https://sample.example";

const links: Record<string, [string, string][]> = {
  [`${site}/`]: [
    ["ごはん", `${site}/list/rice`],
    ["麺", `${site}/list/noodle`],
    ["値の一覧", `${site}/list/values`],
    ["飲み物", `${site}/list/drink`],
    ["無くなったページ", `${site}/gone`],
    ["たくさんの品", `${site}/many`],
    ["ほかの店", `${site}/${encodeURIComponent("品書き")}`],
    ["栄養成分", "https://files.example/menu.pdf"],
  ],
  [`${site}/list/rice`]: [
    ["見本丼", `${site}/item/1`],
    ["見本カレー", `${site}/item/2`],
  ],
  [`${site}/list/noodle`]: [["見本うどん", `${site}/item/3`]],
  [`${site}/list/drink`]: [
    ["見本茶", `${site}/item/4`],
    ["見本茶の画像", `${site}/item/4`],
    ["お知らせ", `${site}/news`],
  ],
  [`${site}/list/values`]: [
    ["戻る", `${site}/`],
    ["栄養成分", `${site}/current.pdf`],
  ],
  [`${site}/many`]: Array.from({ length: 401 }, (_, index) => ["品", `${site}/many/${index}`]),
};

const openSample = (url: string): OpenedPage => {
  if (url === `${site}/gone`) {
    return {
      url,
      result: "failed",
      failure: { reason: "source_error", cause: { type: "status", status: 404 } },
    };
  }
  return {
    url,
    result: "opened",
    passedHosts: [],
    contentHash: `hash of ${url}`,
    title: "見本",
    content: composeContent(url),
  };
};

const composeContent = (url: string): PageContent => {
  if (url.endsWith(".png"))
    return {
      kind: "image",
      mediaType: "image/png",
      bytes: new Uint8Array(),
      pageCount: 1,
      linesByPage: [],
    };
  if (url.endsWith(".pdf")) return { kind: "pdf", lines: [writeLine("見本丼 620kcal")] };
  return {
    kind: "html",
    lines: [writeLine(url === `${site}/list/values` ? "見本丼 620kcal" : "見本の案内")],
    links: (links[url] ?? []).map(([label, href]) => ({ text: label, url: href })),
  };
};

const writeLine = (text: string) => ({ page: { cells: [] }, y: 0, height: 0, cells: [], text });
