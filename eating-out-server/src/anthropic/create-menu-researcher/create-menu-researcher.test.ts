import { beforeEach, describe, expect, type Mock, type MockInstance, test, vi } from "vitest";
import type { OpenedPage } from "../../../source-worker/opened-page";
import { createSiteExplorer } from "../../domain/create-site-explorer";
import type { MenuResearcher, PermitCall, ReadingRequest } from "../../domain/menu-researcher";
import { parseDomain } from "../../domain/parse-domain";
import {
  type AiReply,
  type AiRequest,
  answerAsAi,
  callTool,
  text,
} from "../../testing/answer-as-ai";
import { createMenuResearcher } from "./index";

describe("AI への表の調べものの頼み方", () => {
  let fetchSpy: MockInstance<typeof fetch>;
  let replies: AiReply[];
  let requests: AiRequest[];
  let record: Mock<(usage: unknown) => Promise<void>>;
  let permitCall: Mock<PermitCall>;
  let controller: AbortController;
  beforeEach(() => {
    controller = new AbortController();
    replies = [];
    requests = [];
    record = vi.fn<typeof record>().mockResolvedValue();
    permitCall = vi.fn<PermitCall>().mockResolvedValue(record);
    fetchSpy = vi.spyOn(globalThis, "fetch").mockImplementation((_, init) =>
      answerAsAi(init?.body, (request) => {
        requests.push(request);
        return replies.shift() ?? { content: [text("終わり")] };
      }),
    );
  });

  describe("読むページを探すとき", () => {
    let open: Mock<OpenPages>;
    let find: () => ReturnType<MenuResearcher["findPages"]>;
    let explorer: ReturnType<typeof createSiteExplorer>;
    beforeEach(() => {
      const domain = parseDomain("sample.example");
      const domains = domain === undefined ? [] : [domain];
      open = vi.fn<OpenPages>(async (urls) => urls.map(openSample));
      explorer = createSiteExplorer(domains, open);
      find = () =>
        createResearcher().findPages(
          { shop: { name: "見本食堂", domains }, today: "2040-10-01", explorer },
          permitCall,
          controller.signal,
        );
    });

    test("時間が切れたら、探す AI も検索も呼ばないこと", async () => {
      replies = [
        useTools(callTool("open_page", { url: "https://sample.example/" })),
        useTools(callTool("search_site", { words: "栄養成分" })),
      ];
      permitCall
        .mockResolvedValueOnce(record)
        .mockResolvedValueOnce(record)
        .mockImplementationOnce(async () => {
          controller.abort();
          return record;
        });
      expect(await find()).toMatchObject({ result: "failed" });
      expect(requests).toHaveLength(2);
      expect(await find()).toMatchObject({ result: "failed" });
      expect(requests).toHaveLength(2);
    });

    test("検索で見つけたページを開き、選んで終えたら、続けて聞かずに終えること", async () => {
      replies = [
        useTools(callTool("open_page", { url: "https://sample.example/" })),
        useTools(callTool("search_site", { words: "栄養成分" })),
        { content: [searchResult], usage: { webSearchCount: 1 } },
        useTools(callTool("open_page", { url: "https://www.sample.example/menu" })),
        useTools(callTool("choose_page", { url: "https://www.sample.example/menu" })),
        useTools(callTool("finish", { result: "chosen" })),
      ];
      expect(await find()).toEqual({ result: "answered", value: undefined });
      expect(explorer.readFinding()).toMatchObject({
        pageUrls: ["https://www.sample.example/menu"],
      });
      expect(requests).toHaveLength(6);
      expect(requests[4]?.messages.at(-1)).toMatchObject({
        content: [{ type: "tool_result", content: expect.stringContaining("見本の表") }],
      });
      expect(record.mock.calls.map(([usage]) => usage)).toEqual(
        [0, 0, 1, 0, 0, 0].map((webSearchCount) =>
          expect.objectContaining({ webSearchCount, outputTokens: 100 }),
        ),
      );
    });

    test("検索は別の会話で公式のドメインに限って行い、探す会話には題と URL だけを残すこと", async () => {
      replies = [
        useTools(callTool("open_page", { url: "https://sample.example/" })),
        useTools(callTool("search_site", { words: "栄養成分" })),
        { content: [searchResult] },
      ];
      await find();
      expect(requests[0]?.tools?.map(({ name }) => name)).not.toContain("web_search");
      expect(requests[2]?.messages).toHaveLength(1);
      expect(requests[2]?.tools).toMatchObject([
        {
          type: "web_search_20260318",
          max_uses: 1,
          allowed_domains: ["sample.example"],
          allowed_callers: ["direct"],
        },
      ]);
      expect(requests[3]?.messages.at(-1)).toMatchObject({
        content: [{ type: "tool_result", content: "見本 https://www.sample.example/menu" }],
      });
      expect(JSON.stringify(requests[3])).not.toContain("検索の中身");
    });

    test("検索の前に、呼んではいけなくなったら、探すのをやめること", async () => {
      replies = [
        useTools(callTool("open_page", { url: "https://sample.example/" })),
        useTools(callTool("search_site", { words: "栄養成分" })),
      ];
      permitCall
        .mockResolvedValueOnce(record)
        .mockResolvedValueOnce(record)
        .mockResolvedValueOnce(undefined);
      expect(await find()).toEqual({ result: "stopped" });
      expect(requests).toHaveLength(2);
    });

    test("やりとりを Anthropic の側に残さず、鍵を渡さないこと", async () => {
      await find();
      expect(requests[0]).not.toHaveProperty("thread");
      expect(JSON.stringify(requests[0])).not.toContain("test-key");
    });

    test("断りと、出力の上限で終わったら、使えない答えとして返すこと", async () => {
      replies = [{ content: [], stopReason: "refusal" }];
      expect(await find()).toEqual({ result: "unusable", errorType: "ended_by_refusal" });
      replies = [{ content: [], stopReason: "max_tokens" }];
      expect(await find()).toEqual({ result: "unusable", errorType: "ended_by_max_tokens" });
      expect(record).toHaveBeenCalledTimes(2);
    });

    test("呼んではいけなくなったら、次を呼ばずに止まること", async () => {
      replies = [useTools(callTool("open_page", { url: "https://sample.example/" }))];
      permitCall.mockResolvedValueOnce(record).mockResolvedValueOnce(undefined);
      expect(await find()).toEqual({ result: "stopped" });
      expect(requests).toHaveLength(1);
    });

    test("ページを開く Worker の例外は、AI に渡さず、外へ投げること", async () => {
      open.mockRejectedValue(new Error("ブラウザを起動できない"));
      replies = [useTools(callTool("open_page", { url: "https://sample.example/" }))];
      await expect(find()).rejects.toThrow("ブラウザを起動できない");
      expect(requests).toHaveLength(1);
    });

    test("API に断られたら、種類だけを伝えて失敗にすること", async () => {
      fetchSpy.mockImplementation(async () => refuse("authentication_error", 401));
      expect(await find()).toEqual({ result: "failed", errorType: "authentication_error" });
      expect(record.mock.calls).toEqual([[nothing]]);
    });

    test("検索だけが断られたら、検索だけを使った量0で渡すこと", async () => {
      fetchSpy
        .mockImplementationOnce(answerWith(callTool("open_page", { url: siteUrl })))
        .mockImplementationOnce(answerWith(callTool("search_site", { words: "栄養成分" })))
        .mockImplementation(async () => refuse("rate_limit_error", 429));
      expect(await find()).toEqual({ result: "failed", errorType: "rate_limit_error" });
      expect(record.mock.calls).toEqual([[usedTokens], [usedTokens], [nothing]]);
    });

    test("つながらなければ、使った量を渡さず、見積もりを残すこと", async () => {
      fetchSpy.mockRejectedValue(new Error("切断"));
      expect(await find()).toEqual({ result: "failed", errorType: "connection_error" });
      expect(record).not.toHaveBeenCalled();
    });

    test("最後の回のあとは、次の呼び出しの見積もりを残さないこと", async () => {
      replies = Array.from({ length: 41 }, () => useTools(callTool("open_page", { url: siteUrl })));
      expect(await find()).toEqual({ result: "answered", value: undefined });
      expect(requests).toHaveLength(40);
      expect(permitCall).toHaveBeenCalledTimes(40);
      expect(record).toHaveBeenCalledTimes(40);
    });
  });

  describe("行を書き出すとき", () => {
    test("書かれた行を読み、使った量を渡すこと", async () => {
      replies = [{ content: [text(JSON.stringify({ rows: [writtenRow] }))] }];
      expect(await read(permitCall)).toEqual({
        result: "answered",
        value: [
          {
            page: 1,
            section: "",
            name: "見本丼",
            size: "並",
            kcal: "620",
            protein: "21.4",
            fat: "18",
            carbohydrate: "80",
            salt: "",
          },
        ],
      });
      expect(record).toHaveBeenCalledWith(
        expect.objectContaining({ inputTokens: 1000, outputTokens: 100 }),
      );
    });

    test("途中で切れた答えと、断りは、使った量を渡し、使えない答えとして返すこと", async () => {
      replies = [
        { content: [text('{"rows":[{"pa')], stopReason: "max_tokens" },
        { content: [], stopReason: "refusal" },
      ];
      expect([await read(permitCall), await read(permitCall)]).toEqual([
        { result: "unusable", errorType: "unreadable_after_max_tokens" },
        { result: "unusable", errorType: "unreadable_after_refusal" },
      ]);
      expect(record).toHaveBeenCalledTimes(2);
    });

    test("時間が切れたら、呼ばないこと", async () => {
      controller.abort();
      expect(await read(permitCall, undefined, controller.signal)).toMatchObject({
        result: "failed",
      });
      expect(requests).toEqual([]);
    });

    test("画像と PDF を、読む指示と一緒に渡すこと", async () => {
      replies = [{ content: [text('{"rows":[]}')] }, { content: [text('{"rows":[]}')] }];
      await read(permitCall, imageOf("image/png"));
      await read(permitCall, imageOf("application/pdf"));
      expect(requests.map(({ messages }) => messages[0]?.content)).toMatchObject([
        [{ type: "image", source: { media_type: "image/png", data: "AQID" } }, { type: "text" }],
        [
          { type: "document", source: { media_type: "application/pdf", data: "AQID" } },
          { type: "text" },
        ],
      ]);
    });

    test("画像の、持ち帰りだけの表の品かどうかを、行に付けて返すこと", async () => {
      const rows = [
        { ...writtenRow, section: "丼", isTakeoutOnly: true },
        { ...writtenRow, section: "丼", isTakeoutOnly: false },
      ];
      replies = [{ content: [text(JSON.stringify({ rows }))] }];
      expect(await read(permitCall, imageOf("application/pdf"))).toMatchObject({
        result: "answered",
        value: [{ isTakeoutOnly: true }, { isTakeoutOnly: false }],
      });
    });

    test("何枚かに分けて読む PDF は、読む枚の番号を伝え、PDF をキャッシュに置くこと", async () => {
      replies = [{ content: [text('{"rows":[]}')] }];
      await read(permitCall, { ...imageOf("application/pdf"), ...longPdf });
      expect(requests[0]?.messages[0]?.content).toMatchObject([
        { type: "document", cache_control: { type: "ephemeral" } },
        { type: "text", text: expect.stringContaining("4 枚目から 6 枚目") },
      ]);
      const [[estimate] = []] = permitCall.mock.calls;
      expect(estimate?.inputTokens).toBeGreaterThan(60_000);
    });

    test("400 は、画像ならその画像だけの失敗、文なら頼み方の失敗とすること", async () => {
      fetchSpy.mockImplementation(async () => refuse("invalid_request_error", 400));
      expect([await read(permitCall, imageOf("image/png")), await read(permitCall)]).toEqual([
        { result: "unusable", errorType: "invalid_request_error" },
        { result: "failed", errorType: "invalid_request_error" },
      ]);
      expect(record.mock.calls).toEqual([[nothing], [nothing]]);
    });

    test("つながらないか、答えの途中で落ちたら、使った量を渡さず、見積もりを残すこと", async () => {
      fetchSpy.mockRejectedValueOnce(new Error("切断"));
      fetchSpy.mockRejectedValueOnce(new Error("切断"));
      fetchSpy.mockRejectedValueOnce(new Error("切断"));
      fetchSpy.mockImplementation(async () => failInStream("overloaded_error"));
      expect([await read(permitCall), await read(permitCall)]).toEqual([
        { result: "failed", errorType: "connection_error" },
        { result: "failed", errorType: "overloaded_error" },
      ]);
      expect(record).not.toHaveBeenCalled();
    });

    test("呼んではいけなければ、呼ばないこと", async () => {
      permitCall.mockResolvedValue(undefined);
      expect(await read(permitCall)).toEqual({ result: "stopped" });
      expect(fetchSpy).not.toHaveBeenCalled();
    });
  });

  test("スイッチが切ってあるか、鍵が無いか空なら、調べる口を作らないこと", () => {
    expect([
      createMenuResearcher({ MENU_RESEARCH: "false", ANTHROPIC_API_KEY: "test-key" }),
      createMenuResearcher({ MENU_RESEARCH: "true" }),
      createMenuResearcher({ MENU_RESEARCH: "true", ANTHROPIC_API_KEY: "" }),
    ]).toEqual([undefined, undefined, undefined]);
  });
});

type OpenPages = (urls: readonly string[]) => Promise<OpenedPage[]>;

const createResearcher = (): MenuResearcher => {
  const researcher = createMenuResearcher({ MENU_RESEARCH: "true", ANTHROPIC_API_KEY: "test-key" });
  if (researcher === undefined) throw new Error("鍵があるのに、調べる口が無い");
  return researcher;
};

const read = (
  permitCall: Parameters<MenuResearcher["readRows"]>[1],
  source: ReadingRequest["source"] = { kind: "text", text: "見本の表" },
  signal = new AbortController().signal,
) => createResearcher().readRows({ shopName: "見本食堂", source }, permitCall, signal);

const imageOf = (mediaType: "image/png" | "application/pdf"): ReadingRequest["source"] => ({
  kind: "image",
  page: 1,
  mediaType,
  bytes: new Uint8Array([1, 2, 3]),
  pageCount: 1,
});

const longPdf = { pageCount: 20, pagesToRead: { first: 4, last: 6 } };

const writtenRow = {
  page: 1,
  section: "",
  name: "見本丼",
  size: "並",
  kcal: "620",
  p: "21.4",
  f: "18",
  c: "80",
  salt: "",
};

const searchResult = {
  type: "web_search_tool_result",
  tool_use_id: "srvtoolu_1",
  content: [
    {
      type: "web_search_result",
      url: "https://www.sample.example/menu",
      title: "見本",
      encrypted_content: "検索の中身",
      page_age: null,
    },
  ],
};

const useTools = (...content: AiReply["content"]): AiReply => ({ content, stopReason: "tool_use" });

const siteUrl = "https://sample.example/";

const nothing = {
  inputTokens: 0,
  cacheReadInputTokens: 0,
  cacheCreationInputTokens: 0,
  outputTokens: 0,
  webSearchCount: 0,
};

const usedTokens = { ...nothing, inputTokens: 1000, outputTokens: 100 };

const answerWith =
  (...content: AiReply["content"]) =>
  (_: unknown, init?: RequestInit): Promise<Response> =>
    answerAsAi(init?.body, () => useTools(...content));

const failInStream = (type: string): Response =>
  new Response(
    `event: error\ndata: ${JSON.stringify({ type: "error", error: { type, message: "断り" } })}\n\n`,
    { headers: { "Content-Type": "text/event-stream" } },
  );

const refuse = (type: string, status: number): Response =>
  Response.json({ type: "error", error: { type, message: "断り" } }, { status });

const openSample = (url: string): OpenedPage => ({
  url,
  result: "opened",
  passedHosts: [],
  contentHash: "hash",
  title: "見本の表",
  content: { kind: "html", lines: [], links: [] },
});
