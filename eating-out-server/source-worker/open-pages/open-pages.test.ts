import { env } from "cloudflare:test";
import { R } from "@praha/byethrow";
import { beforeEach, describe, expect, type Mock, type MockInstance, test, vi } from "vitest";
import { createSampleTable } from "../../src/domain/check-menu-rows/testing/create-sample-table";
import { type Domain, parseDomain } from "../../src/domain/parse-domain";
import {
  html,
  listRequestedUrls,
  nestedTooDeep,
  pdf,
  redirect,
  serveSites,
  type Site,
  status,
} from "../../src/testing/serve-sites";
import type { OpenedPage, PagesToOpen } from "../opened-page";
import type { PageRenderer } from "../page-renderer";
import { openPages } from "./index";

describe("いくつものページを開くこと", () => {
  let site: Site;
  let fetchSpy: MockInstance<typeof fetch>;
  let render: Mock<PageRenderer["render"]>;
  let close: Mock<PageRenderer["close"]>;
  let launchRenderer: Mock<() => Promise<PageRenderer>>;
  beforeEach(() => {
    site = {
      "https://group.example/static": html(published),
      "https://group.example/list": html(unpublished),
      "https://group.example/empty": html("<div id=app></div>"),
      "https://group.example/gone": status(410),
      "https://group.example/deep": nestedTooDeep,
      "https://group.example/table.png": () => new Response(png),
      "https://group.example/scan.pdf": pdf([{ cells: [] }]),
      "https://group.example/table.pdf": pdf(createSampleTable("all").pages),
      "https://group.example/moved": redirect("https://files.other.example/table.pdf"),
      "https://files.other.example/table.pdf": pdf(createSampleTable("all").pages),
      "https://files.other.example/page": html(published),
    };
    fetchSpy = serveSites(site);
    render = vi.fn<PageRenderer["render"]>(() => Promise.resolve(R.succeed(rendered)));
    close = vi.fn<PageRenderer["close"]>(() => Promise.resolve());
    launchRenderer = vi.fn<() => Promise<PageRenderer>>(() => Promise.resolve({ render, close }));
  });

  const open = (paths: string[], overrides: Partial<PagesToOpen> = {}) =>
    openPages(createRequest(paths, overrides), launchRenderer);

  describe("取った HTML に kcal の付いた数字があるとき", () => {
    test("ブラウザを使わずに、題と行とリンクを返すこと", async () => {
      expect(await open(["/static"])).toMatchObject([
        {
          url: "https://group.example/static",
          result: "opened",
          passedHosts: ["group.example"],
          contentHash: expect.stringMatching(/^[\da-f]{64}$/u),
          title: "見本のページ",
          content: {
            kind: "html",
            lines: expect.arrayContaining([expect.objectContaining({ text: "見本丼   650kcal" })]),
            links: [{ text: "一覧", url: "https://group.example/list" }],
          },
        },
      ]);
      expect(launchRenderer).not.toHaveBeenCalled();
    });

    test("いつもブラウザで開くときは、動かしたあとの行を返し、指紋は変えないこと", async () => {
      const [unrendered] = await open(["/static"]);
      const [opened] = await open(["/static"], { isRendered: true });
      expect(opened).toMatchObject({ title: "動かしたあと" });
      expect(readHash(opened)).toBe(readHash(unrendered));
    });
  });

  test("取った HTML に kcal の付いた数字が無ければ、取った HTML をブラウザに渡し、動かしたあとの文字を返すこと", async () => {
    const opened = await open(["/list", "/empty"]);
    expect(opened).toMatchObject([{ title: "動かしたあと" }, { title: "動かしたあと" }]);
    expect(render.mock.calls.flat()).toEqual(
      expect.arrayContaining([
        { url: "https://group.example/list", html: unpublished },
        { url: "https://group.example/empty", html: "<div id=app></div>" },
      ]),
    );
  });

  test("画像と文字の無い PDF はバイト列で、文字のある PDF は行で返すこと", async () => {
    const opened = await open(["/table.png", "/scan.pdf", "/table.pdf"]);
    expect(opened).toMatchObject([
      { content: { kind: "image", mediaType: "image/png", bytes: png } },
      { content: { kind: "image", mediaType: "application/pdf" } },
      { content: { kind: "pdf" } },
    ]);
    expect(readImageHead(opened[1])).toBe("%PDF-");
    expect(launchRenderer).not.toHaveBeenCalled();
  });

  test("字の対応が壊れた PDF は、取り出せた行も付けて、画像と同じくバイト列で返すこと", async () => {
    site["https://group.example/broken.pdf"] = pdf([{ cells: brokenCells }]);
    const [opened] = await open(["/broken.pdf"]);
    expect(opened).toMatchObject({
      content: { kind: "image", mediaType: "application/pdf", pageCount: 1 },
    });
    expect(readImageHead(opened)).toBe("%PDF-");
    expect(opened).toHaveProperty("content.linesByPage.0.0.text", expect.stringContaining("863"));
    site["https://group.example/scanned.pdf"] = pdf([{ cells: brokenCells.slice(0, 1) }]);
    expect(await open(["/scanned.pdf"])).toMatchObject([
      { content: { kind: "image", linesByPage: [] } },
    ]);
    site["https://group.example/undecoded.pdf"] = pdf([{ cells: undecodedCells }]);
    expect(await open(["/undecoded.pdf"])).toMatchObject([
      {
        content: {
          kind: "image",
          linesByPage: [undecodedCells.map(() => expect.anything()).slice(10)],
        },
      },
    ]);
  });

  describe("公式でないドメインのとき", () => {
    test("公式のページからリンクされた PDF なら、相手の robots.txt を見て開くこと", async () => {
      const urls = [linkedPdf];
      expect(await open(urls, { linkedFiles: urls })).toMatchObject([
        { result: "opened", content: { kind: "pdf" } },
      ]);
      expect(listRequestedUrls(fetchSpy)).toEqual([
        "https://files.other.example/robots.txt",
        linkedPdf,
      ]);
      site["https://files.other.example/robots.txt"] = html("User-agent: *\nDisallow: /");
      expect(await open(urls, { linkedFiles: urls })).toMatchObject([
        { failure: { reason: "robots_disallowed", host: "files.other.example" } },
      ]);
    });

    test("リンクされていないものは、取りに行かずに断ること", async () => {
      expect(await open([linkedPdf, "https://group.example.evil.example/", "だめ"])).toMatchObject(
        Array.from({ length: 3 }, () => ({ failure: { reason: "unofficial_redirect" } })),
      );
      expect(fetchSpy).not.toHaveBeenCalled();
    });

    test("リンクされていても、中身がページなら断ること", async () => {
      const url = "https://files.other.example/page";
      expect(await open([url], { linkedFiles: [url], isRendered: true })).toMatchObject([
        { failure: { reason: "unofficial_redirect", location: url } },
      ]);
      expect(launchRenderer).not.toHaveBeenCalled();
    });

    test("公式のページから転送されたら断り、止まっているドメインなら開かないこと", async () => {
      expect(await open(["/moved"])).toMatchObject([
        { failure: { reason: "unofficial_redirect", location: linkedPdf } },
      ]);
      expect(
        await open([linkedPdf], { linkedFiles: [linkedPdf], stoppedDomains: ["other.example"] }),
      ).toMatchObject([{ failure: { reason: "stopped" } }]);
    });
  });

  test("開けないページがあっても、ほかのページを URL と同じ順に返すこと", async () => {
    render.mockImplementation(({ url }) =>
      Promise.resolve(
        url.endsWith("/list")
          ? R.fail({ reason: "source_error", cause: { type: "timeout" } })
          : R.succeed("<div>".repeat(20_000)),
      ),
    );
    expect(await open(["/gone", "/list", "/deep", "/static"])).toMatchObject([
      { failure: { cause: { type: "status", status: 410 } } },
      { failure: { cause: { type: "timeout" } } },
      { failure: { reason: "unreadable" } },
      { result: "opened" },
    ]);
  });

  describe("ブラウザで表示できなかったとき", () => {
    beforeEach(() => {
      render.mockResolvedValue(R.fail({ reason: "source_error", cause: { type: "timeout" } }));
      site["https://group.example/list"] = html(`${unpublished}<a href="/table.pdf">栄養の表</a>`);
    });

    test("いつもブラウザで開くときは、取った HTML の題とリンクを返すこと", async () => {
      expect(await open(["/list"], { isRendered: true })).toMatchObject([
        {
          title: "見本の一覧",
          content: { links: [{ text: "栄養の表", url: "https://group.example/table.pdf" }] },
        },
      ]);
    });

    test("値を読むときは、値が無かったことにせず、失敗を返すこと", async () => {
      expect(await open(["/list"])).toMatchObject([{ failure: { cause: { type: "timeout" } } }]);
    });
  });

  test("画像を合わせて24MiB まで返し、超えた分は too_large にすること", async () => {
    const large = new Uint8Array(10 * 1024 * 1024);
    large.set(png);
    const paths = ["/1.png", "/2.png", "/3.png"];
    for (const path of paths) site[toUrl(path)] = () => new Response(large);
    const results = (await open(paths)).map((page) =>
      page.result === "opened" ? page.result : page.failure,
    );
    expect(results.filter((result) => result === "opened")).toHaveLength(2);
    expect(results).toContainEqual({ reason: "source_error", cause: { type: "too_large" } });
  });

  describe("ブラウザで開くとき", () => {
    test("1つのブラウザで同時に4ページまで開き、終わったら閉じること", async () => {
      let running = 0;
      let mostRunning = 0;
      render.mockImplementation(async () => {
        running += 1;
        mostRunning = Math.max(mostRunning, running);
        await scheduler.wait(5);
        running -= 1;
        return R.succeed(rendered);
      });
      await open(Array.from({ length: 15 }, () => "/list"));
      expect(mostRunning).toBe(4);
      expect(launchRenderer).toHaveBeenCalledTimes(1);
      expect(close).toHaveBeenCalledTimes(1);
    });

    test("ブラウザが落ちたら、閉じてから例外を投げること", async () => {
      render.mockRejectedValue(new Error("ブラウザが落ちた"));
      await expect(open(["/list"])).rejects.toThrow("ブラウザが落ちた");
      expect(close).toHaveBeenCalledTimes(1);
    });
  });

  test("16ページ以上を断ること", async () => {
    await expect(open(Array.from({ length: 16 }, () => "/static"))).rejects.toThrow("多すぎる");
  });

  test("店のサイトを取って読む Worker の口から呼べること", async () => {
    const opened = await env.SOURCE_READER.openPages(createRequest(["/static", "/table.png"]));
    expect(opened).toMatchObject([
      { title: "見本のページ" },
      { content: { kind: "image", bytes: png } },
    ]);
  });
});

const brokenCells = Array.from({ length: 10 }, (_, line) => [
  { text: "\u0201ーズ見本丼", x: 50, y: 50 + line * 20, width: 70, height: 10 },
  { text: "863", x: 300, y: 50 + line * 20, width: 30, height: 10 },
]).flat();

const undecodedCells = brokenCells.map((cell) => ({
  ...cell,
  text: cell.text.replace("\u0201", "\uFFFD"),
}));

const linkedPdf = "https://files.other.example/table.pdf";
const filler = "<p>見本の案内の文</p>".repeat(8);
const published = `<title>見本のページ</title>${filler}<table><tr><td>見本丼</td><td>650kcal</td></tr></table><a href="/list">一覧</a>`;
const unpublished = `<title>見本の一覧</title>${filler}`;
const rendered = `<title>動かしたあと</title>${filler}<p>見本丼 650kcal</p>`;
const png = Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

const toUrl = (path: string): string => new URL(path, "https://group.example").href;

const createRequest = (paths: string[], overrides: Partial<PagesToOpen> = {}): PagesToOpen => ({
  urls: paths.map((path) => (path.startsWith("/") ? toUrl(path) : path)),
  domains: [toDomain("group.example")],
  stoppedDomains: [],
  linkedFiles: [],
  isRendered: false,
  ...overrides,
});

const toDomain = (text: string): Domain => {
  const domain = parseDomain(text);
  if (domain === undefined) throw new Error("ドメインでない");
  return domain;
};

const readHash = (page: OpenedPage | undefined): string | undefined =>
  page?.result === "opened" ? page.contentHash : undefined;

const readImageHead = (page: OpenedPage | undefined): string | undefined =>
  page?.result === "opened" && page.content.kind === "image"
    ? new TextDecoder().decode(page.content.bytes.subarray(0, 5))
    : undefined;
