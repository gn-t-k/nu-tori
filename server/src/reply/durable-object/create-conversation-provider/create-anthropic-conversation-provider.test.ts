import { APIError } from "@anthropic-ai/sdk";
import { afterEach, beforeEach, describe, expect, type Mock, test, vi } from "vitest";
import { replyWithError } from "../../../estimation/durable-object/create-estimation-provider/testing/reply-with-error";
import { replyWithText } from "../../../estimation/durable-object/create-estimation-provider/testing/reply-with-text";
import { stubAnthropicApi } from "../../../estimation/durable-object/create-estimation-provider/testing/stub-anthropic-api";
import { generateRecordId, recordIdSchema } from "../../../domain/record-id";
import type { PersonalNote } from "../../../personal-note/domain/personal-note";
import { buildDaySituation } from "../../domain/testing/build-day-situation";
import { unknownSupplementaryNutrients } from "../../domain/testing/unknown-supplementary-nutrients";
import type { ConversationProvider } from "../../domain/conversation-provider";
import type { MealSearchResult } from "../../../meal/domain/search-meals";
import type { ReplyContext } from "../../domain/reply-context";
import type { ReplyLookups } from "../../domain/reply-lookups";
import { createAnthropicConversationProvider } from "./create-anthropic-conversation-provider";
import { replyWithTextStream } from "./testing/reply-with-text-stream";
import { replyWithToolUseStream } from "./testing/reply-with-tool-use-stream";

const personalNotes = ["魚は苦手", "夕飯は外食"].map((body, index) => ({
  id: recordIdSchema.parse(`00000000-0000-4000-8000-00000000010${index}`),
  body,
  addedAt: new Date("2026-10-10T00:00:00Z"),
}));

const hashOfAccount1 = "07e998012c1137decdf3efbbb1c3ee6d79b015638cbc197bdbcce1875de4faad";

describe("Anthropic の読み分けと返事の提供元", () => {
  describe("読み分け", () => {
    describe("食事と答えたとき", () => {
      let provider: ConversationProvider;
      let request: ClassificationRequest;
      let requests: ReturnType<typeof stubAnthropicApi>["requests"];
      beforeEach(() => {
        const stub = stubAnthropicApi(async () =>
          replyWithText(JSON.stringify({ label: "meal" }), {
            usage: { input_tokens: 420, output_tokens: 6 },
          }),
        );
        requests = stub.requests;
        provider = createAnthropicConversationProvider(stub.client, "account-1");
        request = { body: "お昼に親子丼", recentMeals: [] };
      });

      test("食事と、使ったトークンを返すこと", async () => {
        const result = await provider.classifySentText(request);

        expect(result).toBeSuccess((reply) => {
          expect(reply).toEqual({
            label: "meal",
            usage: { type: "uncached", inputTokens: 420, outputTokens: 6 },
          });
        });
      });

      test("Haiku 5.5 に、思考を切り、アカウント ID のハッシュを添えて、文章をユーザーのメッセージで渡すこと", async () => {
        await provider.classifySentText(request);

        expect(
          requests.map(({ url, authorization, body }) => ({ url, authorization, body })),
        ).toEqual([
          {
            url: "https://api.anthropic.com/v1/messages",
            authorization: "Bearer test-anthropic-api-key",
            body: expect.objectContaining({
              model: "claude-haiku-5-5",
              thinking: { type: "disabled" },
              metadata: { user_id: hashOfAccount1 },
              messages: [{ role: "user", content: "お昼に親子丼" }],
              output_config: expect.objectContaining({
                effort: "low",
                format: expect.objectContaining({ type: "json_schema" }),
              }),
            }),
          },
        ]);
      });
    });

    describe("直近の食事があるとき", () => {
      test("食事の時刻と料理と材料を文章の前に並べ、推定しているところの食事はそう分かる形で渡すこと", async () => {
        const stub = stubAnthropicApi(async () =>
          replyWithText(JSON.stringify({ label: "conversation" })),
        );
        await createAnthropicConversationProvider(stub.client, "account-1").classifySentText({
          body: "カレー半分残した",
          recentMeals: [
            {
              day: "yesterday",
              eatenAt: "2026-10-09T19:30",
              estimation: "settled",
              dishes: [{ name: "醤油ラーメン", ingredientNames: [] }],
            },
            {
              day: "today",
              eatenAt: "2026-10-10T12:20",
              estimation: "settled",
              dishes: [
                { name: "カレーライス", ingredientNames: ["ご飯", "カレー"] },
                { name: "ポテトサラダ", ingredientNames: ["じゃがいも"] },
              ],
            },
            {
              day: "today",
              eatenAt: "2026-10-10T15:00",
              estimation: "awaiting",
              dishes: [],
            },
          ],
        });

        expect(stub.requests[0]?.body).toMatchObject({
          messages: [
            {
              role: "user",
              content: [
                "直近に記録した食事:",
                "- 昨日 19:30 醤油ラーメン",
                "- 今日 12:20 カレーライス（ご飯、カレー）、ポテトサラダ（じゃがいも）",
                "- 今日 15:00 料理を推定しているところ",
                "",
                "送った文章:",
                "カレー半分残した",
              ].join("\n"),
            },
          ],
        });
      });
    });

    describe("会話と答えたとき", () => {
      let provider: ConversationProvider;
      let request: ClassificationRequest;
      beforeEach(() => {
        const stub = stubAnthropicApi(async () =>
          replyWithText(JSON.stringify({ label: "conversation" })),
        );
        provider = createAnthropicConversationProvider(stub.client, "account-1");
        request = { body: "今日は何を食べようかな", recentMeals: [] };
      });

      test("その答えを返すこと", async () => {
        const result = await provider.classifySentText(request);

        expect(result).toBeSuccess((reply) => {
          expect(reply.label).toBe("conversation");
        });
      });
    });

    describe("決めかねると答えたとき", () => {
      let provider: ConversationProvider;
      let request: ClassificationRequest;
      beforeEach(() => {
        const stub = stubAnthropicApi(async () =>
          replyWithText(JSON.stringify({ label: "unsure" })),
        );
        provider = createAnthropicConversationProvider(stub.client, "account-1");
        request = { body: "今日は何を食べようかな", recentMeals: [] };
      });

      test("その答えを返すこと", async () => {
        const result = await provider.classifySentText(request);

        expect(result).toBeSuccess((reply) => {
          expect(reply.label).toBe("unsure");
        });
      });
    });

    describe("応答が JSON でないとき", () => {
      let provider: ConversationProvider;
      let request: ClassificationRequest;
      beforeEach(() => {
        const stub = stubAnthropicApi(async () => replyWithText("食事です"));
        provider = createAnthropicConversationProvider(stub.client, "account-1");
        request = { body: "お昼に親子丼", recentMeals: [] };
      });

      test("invalid_response の失敗で返すこと", async () => {
        const result = await provider.classifySentText(request);

        expect(result).toBeFailure((error) => {
          expect({ name: error.name, errorType: error.errorType }).toEqual({
            name: "LlmCallError",
            errorType: "invalid_response",
          });
        });
      });
    });

    describe("知らない答えのとき", () => {
      let provider: ConversationProvider;
      let request: ClassificationRequest;
      beforeEach(() => {
        const stub = stubAnthropicApi(async () =>
          replyWithText(JSON.stringify({ label: "snack" })),
        );
        provider = createAnthropicConversationProvider(stub.client, "account-1");
        request = { body: "お昼に親子丼", recentMeals: [] };
      });

      test("invalid_response の失敗で返すこと", async () => {
        const result = await provider.classifySentText(request);

        expect(result).toBeFailure((error) => {
          expect({ name: error.name, errorType: error.errorType }).toEqual({
            name: "LlmCallError",
            errorType: "invalid_response",
          });
        });
      });
    });

    describe("出力の上限で途中で切れたとき", () => {
      let provider: ConversationProvider;
      let request: ClassificationRequest;
      beforeEach(() => {
        const stub = stubAnthropicApi(async () =>
          replyWithText('{"label":', { stopReason: "max_tokens" }),
        );
        provider = createAnthropicConversationProvider(stub.client, "account-1");
        request = { body: "お昼に親子丼", recentMeals: [] };
      });

      test("invalid_response の失敗で返すこと", async () => {
        const result = await provider.classifySentText(request);

        expect(result).toBeFailure((error) => {
          expect({ name: error.name, errorType: error.errorType }).toEqual({
            name: "LlmCallError",
            errorType: "invalid_response",
          });
        });
      });
    });

    describe("安全のために答えなかったとき", () => {
      let provider: ConversationProvider;
      let request: ClassificationRequest;
      beforeEach(() => {
        const stub = stubAnthropicApi(async () => replyWithText("", { stopReason: "refusal" }));
        provider = createAnthropicConversationProvider(stub.client, "account-1");
        request = { body: "お昼に親子丼", recentMeals: [] };
      });

      test("invalid_response の失敗で返すこと", async () => {
        const result = await provider.classifySentText(request);

        expect(result).toBeFailure((error) => {
          expect({ name: error.name, errorType: error.errorType }).toEqual({
            name: "LlmCallError",
            errorType: "invalid_response",
          });
        });
      });
    });

    describe("提供元の呼び出しが失敗したとき", () => {
      describe("HTTP 400 のとき", () => {
        let provider: ConversationProvider;
        let request: ClassificationRequest;
        beforeEach(() => {
          // 前払いのクレジットが尽きたときも 400 で返る
          const stub = stubAnthropicApi(async () =>
            replyWithError(400, "invalid_request_error", "Your credit balance is too low"),
          );
          provider = createAnthropicConversationProvider(stub.client, "account-1");
          request = { body: "お昼に親子丼", recentMeals: [] };
        });

        test("提供元のエラーの種類と、応答のエラーを持つ失敗で返すこと", async () => {
          const result = await provider.classifySentText(request);

          expect(result).toBeFailure((error) => {
            expect({
              errorType: error.errorType,
              causeStatus: error.cause instanceof APIError ? error.cause.status : undefined,
            }).toEqual({ errorType: "invalid_request_error", causeStatus: 400 });
          });
        });
      });

      describe("HTTP 529（過負荷）のとき", () => {
        let provider: ConversationProvider;
        let request: ClassificationRequest;
        beforeEach(() => {
          const stub = stubAnthropicApi(async () =>
            replyWithError(529, "overloaded_error", "Overloaded"),
          );
          provider = createAnthropicConversationProvider(stub.client, "account-1");
          request = { body: "お昼に親子丼", recentMeals: [] };
        });

        test("提供元のエラーの種類と、応答のエラーを持つ失敗で返すこと", async () => {
          const result = await provider.classifySentText(request);

          expect(result).toBeFailure((error) => {
            expect({
              errorType: error.errorType,
              causeStatus: error.cause instanceof APIError ? error.cause.status : undefined,
            }).toEqual({ errorType: "overloaded_error", causeStatus: 529 });
          });
        });
      });

      describe("エラーの種類が応答に無いとき", () => {
        let provider: ConversationProvider;
        let request: ClassificationRequest;
        beforeEach(() => {
          const stub = stubAnthropicApi(async () => new Response("Bad Gateway", { status: 502 }));
          provider = createAnthropicConversationProvider(stub.client, "account-1");
          request = { body: "お昼に親子丼", recentMeals: [] };
        });

        test("提供元のエラーの種類と、応答のエラーを持つ失敗で返すこと", async () => {
          const result = await provider.classifySentText(request);

          expect(result).toBeFailure((error) => {
            expect({
              errorType: error.errorType,
              causeStatus: error.cause instanceof APIError ? error.cause.status : undefined,
            }).toEqual({ errorType: "http_502", causeStatus: 502 });
          });
        });
      });

      describe("つなげなかったとき", () => {
        let provider: ConversationProvider;
        let request: ClassificationRequest;
        beforeEach(() => {
          const stub = stubAnthropicApi(async () => {
            throw new TypeError("fetch failed");
          });
          provider = createAnthropicConversationProvider(stub.client, "account-1");
          request = { body: "お昼に親子丼", recentMeals: [] };
        });

        test("connection_error の失敗で返すこと", async () => {
          const result = await provider.classifySentText(request);

          expect(result).toBeFailure((error) => {
            expect(error.errorType).toBe("connection_error");
          });
        });
      });

      describe("呼び出しの時間の上限を超えたとき", () => {
        let provider: ConversationProvider;
        let request: ClassificationRequest;
        beforeEach(() => {
          vi.useFakeTimers();
          const stub = stubAnthropicApi(() => new Promise(() => {}));
          provider = createAnthropicConversationProvider(stub.client, "account-1");
          request = { body: "お昼に親子丼", recentMeals: [] };
        });

        afterEach(() => {
          vi.useRealTimers();
        });

        test("30 秒で、timed_out の失敗で返すこと", async () => {
          const pending = provider.classifySentText(request);

          await vi.advanceTimersByTimeAsync(30_000);

          expect(await pending).toBeFailure((error) => {
            expect(error.errorType).toBe("timed_out");
          });
        });
      });
    });
  });

  describe("覚えていることの読み取り", () => {
    describe("番号で答えたとき", () => {
      let stub: ReturnType<typeof stubAnthropicApi>;
      let provider: ConversationProvider;
      beforeEach(() => {
        stub = stubAnthropicApi(async () =>
          replyWithText(
            JSON.stringify({
              changes: [
                {
                  who: "本人",
                  certainty: "言い切っている",
                  kind: "add",
                  number: 0,
                  text: "肉は苦手",
                },
                {
                  who: "本人",
                  certainty: "言い切っている",
                  kind: "replace",
                  number: 2,
                  text: "夕飯は自炊",
                },
                { who: "本人", certainty: "言い切っている", kind: "remove", number: 1, text: "" },
                { who: "本人", certainty: "言い切っている", kind: "remove", number: 3, text: "" },
                {
                  who: "本人",
                  certainty: "言い切っている",
                  kind: "ask",
                  number: 0,
                  text: "痛風がある",
                },
                {
                  who: "ほかの人",
                  certainty: "言い切っている",
                  kind: "add",
                  number: 0,
                  text: "卵は食べられない",
                },
                {
                  who: "本人",
                  certainty: "かもしれない",
                  kind: "ask",
                  number: 0,
                  text: "妊娠している",
                },
              ],
            }),
          ),
        );
        provider = createAnthropicConversationProvider(stub.client, "account-1");
      });

      test("番号を ID に直し、無い番号と、ほかの人のことと、言い切っていないことを落とすこと", async () => {
        const result = await provider.readPersonalNoteChanges({
          body: "最近は自炊です",
          notes: personalNotes,
        });

        expect(result).toBeSuccess((read) => {
          expect(read.changes).toEqual([
            { type: "remove", noteId: personalNotes[0]?.id },
            { type: "replace", noteId: personalNotes[1]?.id, body: "夕飯は自炊" },
            { type: "add", body: "肉は苦手" },
            { type: "ask", body: "痛風がある" },
          ]);
        });
      });

      test("今の一覧に番号を付けて、文章と一緒に渡すこと", async () => {
        await provider.readPersonalNoteChanges({ body: "最近は自炊です", notes: personalNotes });

        expect(stub.requests.map(({ body }) => body)).toEqual([
          expect.objectContaining({
            model: "claude-haiku-5-5",
            metadata: { user_id: hashOfAccount1 },
            messages: [
              {
                role: "user",
                content: "一覧:\n1. 魚は苦手\n2. 夕飯は外食\n\n送った文章:\n最近は自炊です",
              },
            ],
          }),
        ]);
      });
    });

    describe("いくつもの文がある覚えていることの、一部だけが変わったと答えたとき", () => {
      let stub: ReturnType<typeof stubAnthropicApi>;
      let notes: PersonalNote[];
      beforeEach(() => {
        notes = ["朝はパン。えびは苦手。\n夕飯は外食。お酒は週末だけ。", "魚は苦手"].map(
          (body) => ({
            id: generateRecordId(),
            body,
            addedAt: new Date("2026-10-10T00:00:00Z"),
          }),
        );
        const change = { who: "本人", certainty: "言い切っている" };
        stub = stubAnthropicApi(async () =>
          replyWithText(
            JSON.stringify({
              changes: [
                { ...change, kind: "remove", number: 2, text: "" },
                { ...change, kind: "remove", number: 3, text: "" },
                { ...change, kind: "replace", number: 3, text: "夕飯は自炊" },
              ],
            }),
          ),
        );
      });

      test("1文ずつに番号を付けて渡し、変わった文だけを入れ替えた1つの書き換えにすること", async () => {
        const result = await createAnthropicConversationProvider(
          stub.client,
          "account-1",
        ).readPersonalNoteChanges({ body: "最近は自炊です", notes });

        expect(stub.requests.map(({ body }) => body)).toEqual([
          expect.objectContaining({
            messages: [
              {
                role: "user",
                content: expect.stringMatching(
                  /^一覧:\n1\. 朝はパン\n2\. えびは苦手\n3\. 夕飯は外食\n4\. お酒は週末だけ\n5\. 魚は苦手\n\n/,
                ),
              },
            ],
          }),
        ]);
        expect(result).toBeSuccess((read) => {
          expect(read.changes).toEqual([
            {
              type: "replace",
              noteId: notes[0]?.id,
              body: "朝はパン。\n夕飯は自炊。お酒は週末だけ。",
            },
          ]);
        });
      });
    });

    test("読めない答えは失敗にすること", async () => {
      const stub = stubAnthropicApi(async () => replyWithText("{"));
      const provider = createAnthropicConversationProvider(stub.client, "account-1");

      expect(
        await provider.readPersonalNoteChanges({ body: "最近は自炊です", notes: personalNotes }),
      ).toBeFailure((error) => {
        expect(error.errorType).toBe("invalid_response");
      });
    });
  });

  describe("写真の読み分け", () => {
    test("Haiku に写真と添えた文を渡し、答えを返すこと", async () => {
      const stub = stubAnthropicApi(async () => replyWithText('{"label":"conversation"}'));

      const result = await createAnthropicConversationProvider(
        stub.client,
        "account-1",
      ).classifyPhotos({ photos: [new Uint8Array([1]).buffer], caption: "どれがいいかな？" });

      expect(stub.requests.map(({ body }) => body)).toEqual([
        expect.objectContaining({
          model: "claude-haiku-5-5",
          metadata: { user_id: hashOfAccount1 },
          messages: [
            {
              role: "user",
              content: [
                {
                  type: "image",
                  source: { type: "base64", media_type: "image/jpeg", data: "AQ==" },
                },
                { type: "text", text: '添えた文: "どれがいいかな？"' },
              ],
            },
          ],
        }),
      ]);
      expect(result).toBeSuccess(({ label }) => {
        expect(label).toBe("conversation");
      });
    });
  });

  describe("返事", () => {
    describe("本文と指し示す食事を流して答えたとき", () => {
      let provider: ConversationProvider;
      let requests: ReturnType<typeof stubAnthropicApi>["requests"];
      beforeEach(() => {
        const stub = stubAnthropicApi(async (signal) =>
          replyWithTextStream(
            [
              '{"body":"お昼の',
              "親子丼、",
              `いいですね。","mealIds":["${mealId}"],"repeatedMeals":[],"corrections":[]}`,
            ],
            {
              type: "stop",
              stopReason: "end_turn",
              usage: {
                input_tokens: 2400,
                output_tokens: 180,
                cache_creation_input_tokens: 2000,
                cache_read_input_tokens: 300,
              },
            },
            signal,
          ),
        );
        requests = stub.requests;
        provider = createAnthropicConversationProvider(stub.client, "account-1");
      });

      test("本文と、指し示す食事と、使ったトークンを返すこと", async () => {
        const result = await provider.generateReply(
          { context, photos: [], lookups: noLookups, onText: () => {} },
          neverEnds(),
        );

        expect(result).toBeSuccess((reply) => {
          expect(reply).toEqual({
            body: "お昼の親子丼、いいですね。",
            mealIds: [mealId],
            corrections: [],
            repeatedMeals: [],
            usage: {
              type: "cached",
              inputTokens: 2400,
              outputTokens: 180,
              cacheCreationInputTokens: 2000,
              cacheReadInputTokens: 300,
            },
          });
        });
      });

      test("Sonnet 5.5 に、記録を調べるツールと、アカウント ID のハッシュを添えて、流す形で頼むこと", async () => {
        await provider.generateReply(
          { context, photos: [], lookups: noLookups, onText: () => {} },
          neverEnds(),
        );

        expect(requests).toEqual([
          {
            url: "https://api.anthropic.com/v1/messages",
            authorization: "Bearer test-anthropic-api-key",
            body: expect.objectContaining({
              model: "claude-sonnet-5-5",
              thinking: { type: "adaptive" },
              tools: [
                expect.objectContaining({ name: "search_meals", strict: true }),
                expect.objectContaining({ name: "summarize_intake", strict: true }),
                expect.objectContaining({ name: "summarize_nutrients", strict: true }),
                expect.objectContaining({ name: "read_weight_history", strict: true }),
                expect.objectContaining({ name: "find_foods", strict: false }),
                expect.objectContaining({ name: "compare_with_remaining", strict: false }),
                expect.objectContaining({ name: "read_guide", strict: false }),
                expect.objectContaining({ name: "view_photos", strict: false }),
              ],
              metadata: { user_id: hashOfAccount1 },
              stream: true,
              output_config: expect.objectContaining({
                format: expect.objectContaining({ type: "json_schema" }),
              }),
            }),
          },
        ]);
      });

      test("店の品を調べられないなら、店のことを指示に書かないこと", async () => {
        await provider.generateReply(
          { context, photos: [], lookups: noLookups, onText: () => {} },
          neverEnds(),
        );

        expect(requests[0]?.body).toMatchObject({
          system: [{ text: expect.not.stringContaining("find_shop_items") }],
        });
      });

      test("店の品を調べられるなら、そのツールを足し、使いどきを指示に書くこと", async () => {
        await provider.generateReply(
          {
            context,
            photos: [],
            lookups: { ...noLookups, findShopItems: failLookingUp },
            onText: () => {},
          },
          neverEnds(),
        );

        expect(requests[0]?.body).toMatchObject({
          system: [{ text: expect.stringContaining("find_shop_items") }],
          tools: expect.arrayContaining([
            expect.objectContaining({ name: "find_shop_items", strict: true }),
          ]),
        });
      });

      test("指示を system に置き、文脈の窓・記録の値・新しい発言の順にユーザーのメッセージで渡し、指示と窓とメッセージの終わりにキャッシュの印を付けること", async () => {
        await provider.generateReply(
          { context, photos: [], lookups: noLookups, onText: () => {} },
          neverEnds(),
        );

        expect(requests[0]?.body).toMatchObject({
          cache_control: { type: "ephemeral" },
          system: [{ text: expect.stringContaining("返事"), cache_control: { type: "ephemeral" } }],
          messages: [
            {
              role: "user",
              content: [
                { type: "text", text: "# 直近の会話と記録" },
                {
                  type: "text",
                  text: expect.stringContaining("07:00 ユーザー: 朝ごはん何がいい？"),
                },
                {
                  type: "text",
                  text: expect.stringContaining("07:00 あなた: たんぱく質を足しましょう"),
                },
                {
                  type: "text",
                  text: expect.stringContaining("12:40 食事を記録（親子丼"),
                  cache_control: { type: "ephemeral" },
                },
                {
                  type: "text",
                  text: expect.stringContaining("親子丼（1 杯）"),
                },
                {
                  type: "text",
                  text: expect.stringMatching(/13:00 ユーザー: お昼は親子丼にしたよ$/),
                },
              ],
            },
          ],
        });
        expect(requests[0]?.body).not.toHaveProperty("messages.0.content.0.cache_control");
        expect(requests[0]?.body).not.toHaveProperty("messages.0.content.2.cache_control");
      });
    });

    test("写真の付いた発言なら、発言のあとに写真と、写真の答え方を渡すこと", async () => {
      const stub = stubAnthropicApi(async () => replyWithText("{}"));

      await createAnthropicConversationProvider(stub.client, "account-1").generateReply(
        {
          context: {
            ...context,
            newUtterance: { ...context.newUtterance, photoIds: [mealId] },
          },
          photos: [new Uint8Array([1]).buffer],
          lookups: noLookups,
          onText: () => {},
        },
        neverEnds(),
      );

      expect(stub.requests[0]?.body).toMatchObject({
        messages: [
          {
            content: [
              {},
              {},
              {},
              {},
              {},
              { text: expect.stringContaining("お昼は親子丼にしたよ") },
              { type: "image", source: { media_type: "image/jpeg", data: "AQ==" } },
              { type: "text", text: expect.stringContaining("写真に無い品や大きさはすすめない") },
            ],
          },
        ],
      });
    });

    test("少し前の発言の写真なら、少し前に送られたことを写真の前に書くこと", async () => {
      const stub = stubAnthropicApi(async () => replyWithText("{}"));

      await createAnthropicConversationProvider(stub.client, "account-1").generateReply(
        { context, photos: [new Uint8Array([1]).buffer], lookups: noLookups, onText: () => {} },
        neverEnds(),
      );

      expect(stub.requests[0]?.body).toMatchObject({
        messages: [
          {
            content: [
              {},
              {},
              {},
              {},
              {},
              { text: expect.stringContaining("お昼は親子丼にしたよ") },
              { type: "text", text: "この発言の少し前に送られた写真:" },
              { type: "image", source: { media_type: "image/jpeg", data: "AQ==" } },
              { type: "text", text: expect.stringContaining("写真に無い品や大きさはすすめない") },
            ],
          },
        ],
      });
    });

    describe("食事の記録を調べてから答えるとき", () => {
      let provider: ConversationProvider;
      let requests: ReturnType<typeof stubAnthropicApi>["requests"];
      let searchMeals: Mock<ReplyLookups["searchMeals"]>;
      const answerInOrder = (...responses: readonly ((signal: AbortSignal) => Response)[]) => {
        let answered = 0;
        const stub = stubAnthropicApi(async (signal) => {
          const respond = responses[Math.min(answered, responses.length - 1)];
          answered += 1;
          if (respond === undefined) {
            throw new Error("応答が無い");
          }
          return respond(signal ?? neverEnds());
        });
        ({ requests } = stub);
        provider = createAnthropicConversationProvider(stub.client, "account-1");
      };
      const generate = (onText: (text: string) => void = () => {}) =>
        provider.generateReply(
          { context, photos: [], lookups: { ...noLookups, searchMeals }, onText },
          neverEnds(),
        );
      const readResultOf = async (name: string, input: unknown, lookups: Partial<ReplyLookups>) => {
        answerInOrder(
          () => replyWithToolUseStream({ toolUses: [{ id: "toolu_1", name, input }] }),
          answer,
        );
        await provider.generateReply(
          { context, photos: [], lookups: { ...noLookups, ...lookups }, onText: () => {} },
          neverEnds(),
        );
        return requests[1]?.body;
      };
      const readResultOfSearching = async (days: { firstDay: string; lastDay: string }) => {
        answerInOrder(
          () =>
            replyWithToolUseStream({
              toolUses: [{ id: "toolu_1", input: { ...curryInSeptember, days } }],
            }),
          answer,
        );
        await generate();
        return requests[1]?.body;
      };
      beforeEach(() => {
        searchMeals = vi.fn<ReplyLookups["searchMeals"]>(() => onlyCurry);
      });

      test("前の写真を見ると、写真をツールの結果に入れること", async () => {
        const viewPhotos = vi.fn<ReplyLookups["viewPhotos"]>(async () => [
          new Uint8Array([1]).buffer,
        ]);

        expect(await readResultOf("view_photos", earlierPhoto, { viewPhotos })).toMatchObject({
          messages: [
            {},
            {},
            {
              content: [
                {
                  type: "tool_result",
                  content: [{ type: "image", source: { data: "AQ==" } }, { type: "text" }],
                },
              ],
            },
          ],
        });
        expect(viewPhotos.mock.calls).toEqual([[earlierPhoto]]);
      });

      test("残っていない写真を見ようとすると、無いと返すこと", async () => {
        expect(
          await readResultOf("view_photos", earlierPhoto, { viewPhotos: async () => [] }),
        ).toMatchObject({ messages: [{}, {}, { content: [{ content: "その写真は無い" }] }] });
      });

      test("AI の渡した条件で探し、答えと、全部の呼び出しを足したトークンを返すこと", async () => {
        answerInOrder(search, answer);

        const result = await generate();

        expect(searchMeals.mock.calls).toEqual([[curryInSeptember]]);
        expect(result).toBeSuccess((reply) => {
          expect(reply).toMatchObject({
            body: "9/12 の夜です。",
            usage: {
              inputTokens: 2500,
              outputTokens: 200,
              cacheCreationInputTokens: 2010,
              cacheReadInputTokens: 1300,
            },
          });
        });
      });

      test("思考とツールの呼び出しをそのまま返し、見つけた食事を結果に添えて、もう一度頼むこと", async () => {
        answerInOrder(search, answer);

        await generate();

        expect(requests[1]?.body).toMatchObject({
          messages: [
            { role: "user" },
            {
              role: "assistant",
              content: [
                { type: "thinking", thinking: "", signature: "signature-1" },
                { type: "tool_use", id: "toolu_1", name: "search_meals", input: curryInSeptember },
              ],
            },
            {
              role: "user",
              content: [
                {
                  type: "tool_result",
                  tool_use_id: "toolu_1",
                  content: [
                    "当てはまる食事: 1食（1日）",
                    "この期間で食事の記録がある日: 28日",
                    "- 2026/09/12(土) 19:30 カレーライス: 700 kcal、P 20 g、F 25 g、C 90 g",
                  ].join("\n"),
                },
              ],
            },
          ],
        });
      });

      test("1つの応答で2つ調べたら、結果を2つとも返すこと", async () => {
        answerInOrder(
          () =>
            replyWithToolUseStream({
              toolUses: [
                { id: "toolu_1", input: curryInSeptember },
                { id: "toolu_2", input: { ...curryInSeptember, words: ["うどん"] } },
              ],
            }),
          answer,
        );

        await generate();

        expect(requests[1]?.body).toMatchObject({
          messages: [{}, {}, { content: [{ tool_use_id: "toolu_1" }, { tool_use_id: "toolu_2" }] }],
        });
      });

      describe("店の品を調べるとき", () => {
        let findShopItems: Mock<NonNullable<ReplyLookups["findShopItems"]>>;
        beforeEach(() => {
          findShopItems = vi.fn<NonNullable<ReplyLookups["findShopItems"]>>(async () => ({
            type: "pending",
          }));
        });

        test("品が空なら店の名前だけで調べ、答えを返すこと", async () => {
          expect(
            await readResultOf("find_shop_items", { shop: "見本屋", item: "" }, { findShopItems }),
          ).toMatchObject({
            messages: [
              {},
              {},
              {
                content: [
                  {
                    content:
                      "この店の値は調べているところで、まだ分からない。メニューの写真があるなら、店の値が分からないことには触れず、写真の品で答える",
                  },
                ],
              },
            ],
          });
          expect(findShopItems.mock.calls).toEqual([[{ shop: "見本屋", item: undefined }]]);
        });

        test("品があれば、品の名前でも調べること", async () => {
          await readResultOf(
            "find_shop_items",
            { shop: "見本屋", item: "見本丼" },
            { findShopItems },
          );

          expect(findShopItems.mock.calls).toEqual([[{ shop: "見本屋", item: "見本丼" }]]);
        });
      });

      describe("期間をまとめるとき", () => {
        test("食べた量のまとめを、AI の渡した期間と区切りで調べて返すこと", async () => {
          const summarizeIntake = vi.fn<ReplyLookups["summarizeIntake"]>(() => ({
            whole: {
              recordedDayCount: 0,
              averagedDayCount: 0,
              average: undefined,
              differenceFromGuide: undefined,
            },
            groups: [],
          }));

          expect(
            await readResultOf(
              "summarize_intake",
              { days: august, by: "day" },
              { summarizeIntake },
            ),
          ).toMatchObject({
            messages: [{}, {}, { content: [{ content: "この期間に食事の記録は無い" }] }],
          });
          expect(summarizeIntake.mock.calls).toEqual([[{ days: august, by: "day" }]]);
        });

        test("ビタミンやミネラルのまとめを、AI の渡した期間と栄養で調べて返すこと", async () => {
          const summarizeNutrients = vi.fn<ReplyLookups["summarizeNutrients"]>(() => ({
            recordedDayCount: 0,
            averagedDayCount: 0,
            nutrients: [],
          }));

          expect(
            await readResultOf(
              "summarize_nutrients",
              { days: august, nutrients: ["iron_mg"] },
              { summarizeNutrients },
            ),
          ).toMatchObject({
            messages: [{}, {}, { content: [{ content: "この期間に食事の記録は無い" }] }],
          });
          expect(summarizeNutrients.mock.calls).toEqual([
            [{ days: august, nutrients: ["iron_mg"] }],
          ]);
        });

        test("体重の移り変わりを、AI の渡した期間と区切りで調べて返すこと", async () => {
          const readWeightHistory = vi.fn<ReplyLookups["readWeightHistory"]>(() => ({
            measuredDayCount: 0,
            change: undefined,
            lightest: undefined,
            heaviest: undefined,
            groups: [],
          }));

          expect(
            await readResultOf(
              "read_weight_history",
              { days: august, by: "month" },
              { readWeightHistory },
            ),
          ).toMatchObject({
            messages: [{}, {}, { content: [{ content: "この期間に体重の記録は無い" }] }],
          });
          expect(readWeightHistory.mock.calls).toEqual([[{ days: august, by: "month" }]]);
        });

        test("1年を超える期間なら、調べずに誤りを返すこと", async () => {
          expect(
            await readResultOf(
              "summarize_intake",
              { days: { firstDay: "2025-08-31", lastDay: "2026-09-01" }, by: "month" },
              {},
            ),
          ).toMatchObject({ messages: [{}, {}, { content: [{ is_error: true }] }] });
        });

        test("日付として読めない期間なら、返事を止めずに誤りを返すこと", async () => {
          expect(
            await readResultOf(
              "summarize_intake",
              { days: { firstDay: "8月", lastDay: "2026-08-31" }, by: "day" },
              {},
            ),
          ).toMatchObject({ messages: [{}, {}, { content: [{ is_error: true }] }] });
        });

        test("日ごとの区切りで31日を超えるなら、調べずに誤りを返すこと", async () => {
          expect(
            await readResultOf(
              "read_weight_history",
              { days: { ...august, lastDay: "2026-09-01" }, by: "day" },
              {},
            ),
          ).toMatchObject({ messages: [{}, {}, { content: [{ is_error: true }] }] });
        });
      });

      describe("食べ物の栄養を調べるとき", () => {
        test("AI の渡した食べ物と量と栄養で調べ、その量の値を返すこと", async () => {
          const findFoods = vi.fn<ReplyLookups["findFoods"]>(() => [
            {
              ...banana,
              foods: [
                {
                  name: "バナナ 生",
                  nutrients: {
                    energy_kcal: 93,
                    protein_g: 0.7,
                    fat_g: 0.1,
                    carbohydrate_g: 18.5,
                    vitamin_c_mg: 16,
                  },
                },
              ],
            },
          ]);

          expect(
            await readResultOf(
              "find_foods",
              { foods: [banana], nutrients: ["vitamin_c_mg"] },
              { findFoods },
            ),
          ).toMatchObject({
            messages: [
              {},
              {},
              {
                content: [
                  {
                    content: expect.stringContaining(
                      "「バナナ 生」の可食部 100 g あたり\n- バナナ 生: 93 kcal、たんぱく質 0.7 g、脂質 0.1 g、炭水化物 18.5 g、ビタミンC 16 mg\n",
                    ),
                  },
                ],
              },
            ],
          });
          expect(findFoods.mock.calls).toEqual([
            [{ foods: [banana], nutrients: ["vitamin_c_mg"] }],
          ]);
        });

        test("10個なら調べること", async () => {
          const findFoods = vi.fn<ReplyLookups["findFoods"]>(() => []);

          await readResultOf(
            "find_foods",
            { foods: Array.from({ length: 10 }, () => banana), nutrients: [] },
            { findFoods },
          );

          expect(findFoods).toHaveBeenCalledOnce();
        });

        test("食べ物が無いなら、調べずに誤りを返すこと", async () => {
          expect(await readResultOf("find_foods", { foods: [], nutrients: [] }, {})).toMatchObject({
            messages: [{}, {}, { content: [{ is_error: true }] }],
          });
        });

        test("食べ物が11個なら、調べずに誤りを返すこと", async () => {
          expect(
            await readResultOf(
              "find_foods",
              { foods: Array.from({ length: 11 }, () => banana), nutrients: [] },
              {},
            ),
          ).toMatchObject({ messages: [{}, {}, { content: [{ is_error: true }] }] });
        });

        test("写真を見る食事の日時が、実在する日時でなければ、見ずに誤りを返すこと", async () => {
          expect(
            await readResultOf("view_photos", { photoIds: [], mealEatenAts: ["昨日の昼"] }, {}),
          ).toMatchObject({ messages: [{}, {}, { content: [{ is_error: true }] }] });
        });

        test("量が 0 g なら、調べずに誤りを返すこと", async () => {
          expect(
            await readResultOf(
              "find_foods",
              { foods: [{ ...banana, edibleGrams: 0 }], nutrients: [] },
              {},
            ),
          ).toMatchObject({ messages: [{}, {}, { content: [{ is_error: true }] }] });
        });

        test("言葉が空なら、調べずに誤りを返すこと", async () => {
          expect(
            await readResultOf(
              "find_foods",
              { foods: [{ ...banana, words: " " }], nutrients: [] },
              {},
            ),
          ).toMatchObject({ messages: [{}, {}, { content: [{ is_error: true }] }] });
        });
      });

      describe("体づくりの手引きを読むとき", () => {
        test("AI の選んだ手引きを読み、その中身を返すこと", async () => {
          const readGuide = vi.fn<ReplyLookups["readGuide"]>(() => "増量の手引き");

          expect(
            await readResultOf("read_guide", { topic: "bulk_pace" }, { readGuide }),
          ).toMatchObject({ messages: [{}, {}, { content: [{ content: "増量の手引き" }] }] });
          expect(readGuide.mock.calls).toEqual([["bulk_pace"]]);
        });

        test("無い手引きなら、読まずに誤りを返すこと", async () => {
          expect(await readResultOf("read_guide", { topic: "supplements" }, {})).toMatchObject({
            messages: [{}, {}, { content: [{ is_error: true }] }],
          });
        });
      });

      describe("期間が読めないとき", () => {
        test("実在しない日なら、探さずに誤りを返すこと", async () => {
          expect(
            await readResultOfSearching({ firstDay: "2026-09-01", lastDay: "2026-09-31" }),
          ).toMatchObject({
            messages: [{}, {}, { content: [{ tool_use_id: "toolu_1", is_error: true }] }],
          });
          expect(searchMeals).not.toHaveBeenCalled();
        });

        test("最初の日が最後の日より後なら、探さずに誤りを返すこと", async () => {
          expect(
            await readResultOfSearching({ firstDay: "2026-09-30", lastDay: "2026-09-01" }),
          ).toMatchObject({
            messages: [{}, {}, { content: [{ tool_use_id: "toolu_1", is_error: true }] }],
          });
          expect(searchMeals).not.toHaveBeenCalled();
        });
      });

      test("3回調べたら、4回目はツールを使わせずに答えさせること", async () => {
        answerInOrder(search, search, search, answer);

        const result = await generate();

        expect(result).toBeSuccess();
        expect(requests).toHaveLength(4);
        expect(requests[2]?.body).not.toHaveProperty("tool_choice");
        expect(requests[3]?.body).toMatchObject({ tool_choice: { type: "none" } });
      });

      test("本文を流したあとで調べたら、流した文に別の本文をつなげず、読めない応答にすること", async () => {
        const texts: string[] = [];
        answerInOrder(
          () =>
            replyWithToolUseStream({
              text: '{"body":"調べますね。',
              toolUses: [{ id: "toolu_1", input: curryInSeptember }],
            }),
          answer,
        );

        const result = await generate((text) => texts.push(text));

        expect(result).toBeFailure((error) => {
          expect(error.name).toBe("LlmCallInvalidResponseError");
        });
        expect(texts).toEqual(["調べますね。"]);
      });
    });

    describe("頼む答えの形", () => {
      test("直しを見せられるアプリへの返事では、直せる食事が無くても直しを尋ねること", async () => {
        expect(await readRequestBody([])).toMatchObject({
          system: [{ text: expect.stringContaining("corrections") }],
          output_config: {
            format: { schema: { required: ["repeatedMeals", "body", "mealIds", "corrections"] } },
          },
        });
      });

      test("直しを見せられないアプリへの返事では、直しを尋ねないこと", async () => {
        expect(await readRequestBody(undefined)).toMatchObject({
          system: [{ text: expect.not.stringContaining("corrections") }],
          output_config: { format: { schema: { required: ["repeatedMeals", "body", "mealIds"] } } },
        });
      });
    });

    describe("直しを付けて答えたとき", () => {
      test("番号と、掛ける分数・量・名前・削除を読むこと", async () => {
        const corrections = [
          { number: 1, name: "親子丼", change: "multiply", numerator: 1, denominator: 2 },
          { number: 2, name: "ご飯", change: "set", quantity: 250, unit: "g" },
          { number: 3, name: "唐揚げ", change: "rename", toName: "竜田揚げ" },
          { number: 4, name: "漬物", change: "remove" },
        ];

        expect(await answerWith({ corrections })).toBeSuccess((reply) => {
          expect(reply.corrections).toEqual(corrections);
        });
      });

      test("値の無い直しは、読めない応答にすること", async () => {
        expect(
          await answerWith({ corrections: [{ number: 1, name: "親子丼", change: "multiply" }] }),
        ).toBeFailure((error) => {
          expect(error.name).toBe("LlmCallInvalidResponseError");
        });
      });
    });

    describe("前と同じ食事の記録を付けて答えたとき", () => {
      test("元の食事の日時と、料理の名前を読むこと", async () => {
        const repeatedMeals = [{ eatenAt: "2026-09-12T19:20", dishNames: ["親子丼", "緑茶"] }];

        expect(await answerWith({ repeatedMeals })).toBeSuccess((reply) => {
          expect(reply.repeatedMeals).toEqual(repeatedMeals);
        });
      });

      test("実在しない日なら、読めない応答にすること", async () => {
        expect(
          await answerWith({
            repeatedMeals: [{ eatenAt: "2026-09-31T19:20", dishNames: ["親子丼"] }],
          }),
        ).toBeFailure((error) => {
          expect(error.name).toBe("LlmCallInvalidResponseError");
        });
      });

      test("実在しない時刻なら、読めない応答にすること", async () => {
        expect(
          await answerWith({
            repeatedMeals: [{ eatenAt: "2026-09-12T24:00", dishNames: ["親子丼"] }],
          }),
        ).toBeFailure((error) => {
          expect(error.name).toBe("LlmCallInvalidResponseError");
        });
      });

      test("料理を挙げていなければ、読めない応答にすること", async () => {
        expect(
          await answerWith({ repeatedMeals: [{ eatenAt: "2026-09-12T19:20", dishNames: [] }] }),
        ).toBeFailure((error) => {
          expect(error.name).toBe("LlmCallInvalidResponseError");
        });
      });
    });

    describe("本文を少しずつ流したとき", () => {
      let provider: ConversationProvider;
      let texts: string[];
      beforeEach(() => {
        const stub = stubAnthropicApi(async (signal) =>
          replyWithTextStream(
            [
              '{"bo',
              'dy":"こんに',
              "ちは。\\",
              "n「親子丼」は\\",
              '"良い\\"',
              "です\\u30",
              "42\\ud83c",
              "\\udf5a",
              '","mealIds":[],"repeatedMeals":[],"corrections":[]}',
            ],
            endTurn,
            signal,
          ),
        );
        provider = createAnthropicConversationProvider(stub.client, "account-1");
        texts = [];
      });

      test("JSON の外側を除き、エスケープを戻した本文のできた分を、できた順に onText に渡すこと", async () => {
        const result = await provider.generateReply(
          { context, photos: [], lookups: noLookups, onText: (text) => texts.push(text) },
          neverEnds(),
        );

        expect(texts).toEqual(["こんに", "ちは。", "\n「親子丼」は", '"良い"', "です", "あ", "🍚"]);
        expect(result).toBeSuccess((reply) => {
          expect(reply.body).toBe(texts.join(""));
        });
      });
    });

    describe("JSON が本文から始まらないとき", () => {
      let provider: ConversationProvider;
      let texts: string[];
      beforeEach(() => {
        const stub = stubAnthropicApi(async (signal) =>
          replyWithTextStream(
            [
              `{"mealIds":["${mealId}"],`,
              '"body":"親子丼、',
              'いいですね。","repeatedMeals":[],"corrections":[]}',
            ],
            endTurn,
            signal,
          ),
        );
        provider = createAnthropicConversationProvider(stub.client, "account-1");
        texts = [];
      });

      test("読み終えてから、本文をまとめて onText に渡すこと", async () => {
        await provider.generateReply(
          { context, photos: [], lookups: noLookups, onText: (text) => texts.push(text) },
          neverEnds(),
        );

        expect(texts).toEqual(["親子丼、いいですね。"]);
      });
    });

    describe("出力の上限で途中で切れたとき", () => {
      let provider: ConversationProvider;
      beforeEach(() => {
        const stub = stubAnthropicApi(async (signal) =>
          replyWithTextStream(
            ['{"body":"お昼の親子丼'],
            {
              type: "stop",
              stopReason: "max_tokens",
              usage: {
                input_tokens: 2400,
                output_tokens: 4096,
                cache_creation_input_tokens: 2000,
                cache_read_input_tokens: 300,
              },
            },
            signal,
          ),
        );
        provider = createAnthropicConversationProvider(stub.client, "account-1");
      });

      test("使ったトークンを持つ、読めない応答の失敗で返すこと", async () => {
        const result = await provider.generateReply(
          { context, photos: [], lookups: noLookups, onText: () => {} },
          neverEnds(),
        );

        expect(result).toBeFailure((error) => {
          expect(error).toMatchObject({
            name: "LlmCallInvalidResponseError",
            usage: {
              type: "cached",
              inputTokens: 2400,
              outputTokens: 4096,
              cacheCreationInputTokens: 2000,
              cacheReadInputTokens: 300,
            },
          });
        });
      });
    });

    describe("安全のために答えなかったとき", () => {
      let provider: ConversationProvider;
      beforeEach(() => {
        const stub = stubAnthropicApi(async (signal) =>
          replyWithTextStream(
            [],
            {
              type: "stop",
              stopReason: "refusal",
              usage: {
                input_tokens: 2400,
                output_tokens: 4096,
                cache_creation_input_tokens: 2000,
                cache_read_input_tokens: 300,
              },
            },
            signal,
          ),
        );
        provider = createAnthropicConversationProvider(stub.client, "account-1");
      });

      test("使ったトークンを持つ、読めない応答の失敗で返すこと", async () => {
        const result = await provider.generateReply(
          { context, photos: [], lookups: noLookups, onText: () => {} },
          neverEnds(),
        );

        expect(result).toBeFailure((error) => {
          expect(error).toMatchObject({
            name: "LlmCallInvalidResponseError",
            usage: {
              type: "cached",
              inputTokens: 2400,
              outputTokens: 4096,
              cacheCreationInputTokens: 2000,
              cacheReadInputTokens: 300,
            },
          });
        });
      });
    });

    describe("応答の形が違うとき", () => {
      let provider: ConversationProvider;
      beforeEach(() => {
        const stub = stubAnthropicApi(async (signal) =>
          replyWithTextStream(
            ['{"body":"はい","mealIds":["meal-1"]}'],
            {
              type: "stop",
              stopReason: "end_turn",
              usage: {
                input_tokens: 2400,
                output_tokens: 4096,
                cache_creation_input_tokens: 2000,
                cache_read_input_tokens: 300,
              },
            },
            signal,
          ),
        );
        provider = createAnthropicConversationProvider(stub.client, "account-1");
      });

      test("使ったトークンを持つ、読めない応答の失敗で返すこと", async () => {
        const result = await provider.generateReply(
          { context, photos: [], lookups: noLookups, onText: () => {} },
          neverEnds(),
        );

        expect(result).toBeFailure((error) => {
          expect(error).toMatchObject({
            name: "LlmCallInvalidResponseError",
            usage: {
              type: "cached",
              inputTokens: 2400,
              outputTokens: 4096,
              cacheCreationInputTokens: 2000,
              cacheReadInputTokens: 300,
            },
          });
        });
      });
    });

    describe("提供元の呼び出しが失敗したとき", () => {
      describe("HTTP 400 のとき", () => {
        let provider: ConversationProvider;
        beforeEach(() => {
          const stub = stubAnthropicApi(async () =>
            replyWithError(400, "invalid_request_error", "Workspace spend limit reached"),
          );
          provider = createAnthropicConversationProvider(stub.client, "account-1");
        });

        test("状態コードで見分け、提供元のエラーの種類と応答のエラーを持つ 400 の失敗で返すこと", async () => {
          const result = await provider.generateReply(
            { context, photos: [], lookups: noLookups, onText: () => {} },
            neverEnds(),
          );

          expect(result).toBeFailure((error) => {
            expect({
              name: error.name,
              errorType: "errorType" in error ? error.errorType : undefined,
              causeStatus: error.cause instanceof APIError ? error.cause.status : undefined,
            }).toEqual({
              name: "LlmCallBadRequestError",
              errorType: "invalid_request_error",
              causeStatus: 400,
            });
          });
        });
      });

      describe("HTTP 529（過負荷）のとき", () => {
        let provider: ConversationProvider;
        beforeEach(() => {
          const stub = stubAnthropicApi(async () =>
            replyWithError(529, "overloaded_error", "Overloaded"),
          );
          provider = createAnthropicConversationProvider(stub.client, "account-1");
        });

        test("提供元のエラーの種類を持つ失敗で返すこと", async () => {
          const result = await provider.generateReply(
            { context, photos: [], lookups: noLookups, onText: () => {} },
            neverEnds(),
          );

          expect(result).toBeFailure((error) => {
            expect(error).toMatchObject({
              name: "LlmCallError",
              errorType: "overloaded_error",
            });
          });
        });
      });

      describe("エラーの種類が応答に無いとき", () => {
        let provider: ConversationProvider;
        beforeEach(() => {
          const stub = stubAnthropicApi(async () => new Response("Bad Gateway", { status: 502 }));
          provider = createAnthropicConversationProvider(stub.client, "account-1");
        });

        test("提供元のエラーの種類を持つ失敗で返すこと", async () => {
          const result = await provider.generateReply(
            { context, photos: [], lookups: noLookups, onText: () => {} },
            neverEnds(),
          );

          expect(result).toBeFailure((error) => {
            expect(error).toMatchObject({
              name: "LlmCallError",
              errorType: "http_502",
            });
          });
        });
      });

      describe("流している途中でエラーの出来事が届いたとき", () => {
        let provider: ConversationProvider;
        beforeEach(() => {
          const stub = stubAnthropicApi(async (signal) =>
            replyWithTextStream(
              ['{"body":"お昼の'],
              { type: "error", errorType: "overloaded_error" },
              signal,
            ),
          );
          provider = createAnthropicConversationProvider(stub.client, "account-1");
        });

        test("提供元のエラーの種類を持つ失敗で返すこと", async () => {
          const result = await provider.generateReply(
            { context, photos: [], lookups: noLookups, onText: () => {} },
            neverEnds(),
          );

          expect(result).toBeFailure((error) => {
            expect(error).toMatchObject({
              name: "LlmCallError",
              errorType: "overloaded_error",
            });
          });
        });
      });

      describe("流れが終わりの出来事なしに閉じたとき", () => {
        let provider: ConversationProvider;
        beforeEach(() => {
          const stub = stubAnthropicApi(async (signal) =>
            replyWithTextStream(['{"body":"お昼の'], { type: "cut" }, signal),
          );
          provider = createAnthropicConversationProvider(stub.client, "account-1");
        });

        test("提供元のエラーの種類を持つ失敗で返すこと", async () => {
          const result = await provider.generateReply(
            { context, photos: [], lookups: noLookups, onText: () => {} },
            neverEnds(),
          );

          expect(result).toBeFailure((error) => {
            expect(error).toMatchObject({
              name: "LlmCallError",
              errorType: "stream_ended",
            });
          });
        });
      });

      describe("つなげなかったとき", () => {
        let provider: ConversationProvider;
        beforeEach(() => {
          const stub = stubAnthropicApi(async () => {
            throw new TypeError("fetch failed");
          });
          provider = createAnthropicConversationProvider(stub.client, "account-1");
        });

        test("提供元のエラーの種類を持つ失敗で返すこと", async () => {
          const result = await provider.generateReply(
            { context, photos: [], lookups: noLookups, onText: () => {} },
            neverEnds(),
          );

          expect(result).toBeFailure((error) => {
            expect(error).toMatchObject({
              name: "LlmCallError",
              errorType: "connection_error",
            });
          });
        });
      });

      describe("頼む前に試みの時間の上限（signal）が切れていたとき", () => {
        let provider: ConversationProvider;
        let signal: AbortSignal;
        beforeEach(() => {
          const stub = stubAnthropicApi(() => new Promise(() => {}));
          provider = createAnthropicConversationProvider(stub.client, "account-1");
          signal = AbortSignal.abort();
        });

        test("時間切れの失敗で返すこと", async () => {
          const result = await provider.generateReply(
            { context, photos: [], lookups: noLookups, onText: () => {} },
            signal,
          );

          expect(result).toBeFailure((error) => {
            expect(error.name).toBe("LlmCallTimedOutError");
          });
        });
      });

      describe("流している途中で試みの時間の上限（signal）が切れたとき", () => {
        let provider: ConversationProvider;
        let controller: AbortController;
        beforeEach(() => {
          const stub = stubAnthropicApi(async (signal) =>
            replyWithTextStream(['{"body":"お昼の'], { type: "hang" }, signal),
          );
          provider = createAnthropicConversationProvider(stub.client, "account-1");
          controller = new AbortController();
        });

        test("時間切れの失敗で返すこと", async () => {
          const result = await provider.generateReply(
            { context, photos: [], lookups: noLookups, onText: () => controller.abort() },
            controller.signal,
          );

          expect(result).toBeFailure((error) => {
            expect(error.name).toBe("LlmCallTimedOutError");
          });
        });
      });
    });
  });
});

type ClassificationRequest = Parameters<ConversationProvider["classifySentText"]>[0];

const endTurn = {
  type: "stop",
  stopReason: "end_turn",
  usage: {
    input_tokens: 2400,
    output_tokens: 180,
    cache_creation_input_tokens: 2000,
    cache_read_input_tokens: 300,
  },
} as const;

const failLookingUp = (): never => {
  throw new Error("調べないはずの返事で調べた");
};

const noLookups: ReplyLookups = {
  searchMeals: failLookingUp,
  summarizeIntake: failLookingUp,
  summarizeNutrients: failLookingUp,
  readWeightHistory: failLookingUp,
  findFoods: failLookingUp,
  compareWithRemaining: failLookingUp,
  readGuide: failLookingUp,
  viewPhotos: failLookingUp,
  findShopItems: undefined,
};

const earlierPhoto = { photoIds: [generateRecordId()], mealEatenAts: [] };

const banana = { words: "バナナ 生", edibleGrams: 100 };

const august = { firstDay: "2026-08-01", lastDay: "2026-08-31" };

const curryInSeptember = {
  days: { firstDay: "2026-09-01", lastDay: "2026-09-30" },
  words: ["カレー"],
  slots: [],
};

const onlyCurry: MealSearchResult = {
  matchedMealCount: 1,
  matchedDayCount: 1,
  recordedDayCount: 28,
  mealWithoutDishesCount: 0,
  newestMeals: [
    {
      eatenAt: "2026-09-12T19:30",
      estimation: "settled",
      dishNames: ["カレーライス"],
      unrepeatableDishNames: [],
      nutrients: {
        energyKcal: { type: "exactly", value: 700 },
        proteinG: { type: "exactly", value: 20 },
        fatG: { type: "exactly", value: 25 },
        carbohydrateG: { type: "exactly", value: 90 },
      },
    },
  ],
};

const search = () =>
  replyWithToolUseStream({ toolUses: [{ id: "toolu_1", input: curryInSeptember }] });
const answer = (signal: AbortSignal) =>
  replyWithTextStream(
    ['{"body":"9/12 の夜です。","mealIds":[],"repeatedMeals":[],"corrections":[]}'],
    endTurn,
    signal,
  );

const neverEnds = () => new AbortController().signal;

const mealId = recordIdSchema.parse("00000000-0000-4000-8000-000000000004");

const context: ReplyContext = {
  window: [
    { type: "user_utterance", at: "2026-10-10T07:00", body: "朝ごはん何がいい？", photoIds: [] },
    { type: "ai_utterance", at: "2026-10-10T07:00", body: "たんぱく質を足しましょう" },
    {
      type: "meal_recorded",
      at: "2026-10-10T12:40",
      mealId,
      eatenAt: "2026-10-10T12:30",
      dishNames: ["親子丼"],
    },
  ],
  structuredValues: {
    sentAt: { at: "2026-10-10T13:00", dayOfWeek: "saturday" },
    todayMeals: [
      {
        mealId,
        eatenAt: "2026-10-10T12:30",
        estimation: "settled",
        dishes: [
          {
            name: "親子丼",
            quantity: { value: 1, unit: "杯" },
            nutrients: {
              energyKcal: { type: "exactly", value: 650 },
              proteinG: { type: "exactly", value: 30 },
              fatG: { type: "exactly", value: 18 },
              carbohydrateG: { type: "exactly", value: 90 },
              supplementary: unknownSupplementaryNutrients,
            },
          },
        ],
      },
    ],
    todayNutrients: {
      energyKcal: { type: "exactly", value: 650 },
      proteinG: { type: "exactly", value: 30 },
      fatG: { type: "exactly", value: 18 },
      carbohydrateG: { type: "exactly", value: 90 },
      supplementary: unknownSupplementaryNutrients,
    },
    daySituation: buildDaySituation(),
    yesterdayMeals: [],
    unrepeatableMeals: [],
    previousDays: [],
    weeklyWeightTrend: [],
    lastWeightRecord: undefined,
    goal: undefined,
    personalNotes: [],
    correctableMeals: undefined,
    userEditedMeals: [],
  },
  newUtterance: { at: "2026-10-10T13:00", body: "お昼は親子丼にしたよ", photoIds: [] },
};

const readRequestBody = async (
  correctableMeals: ReplyContext["structuredValues"]["correctableMeals"],
) => {
  const { client, requests } = stubAnthropicApi(async (signal) =>
    replyWithTextStream(
      ['{"body":"いいですね。","mealIds":[],"repeatedMeals":[],"corrections":[]}'],
      endTurn,
      signal,
    ),
  );
  await createAnthropicConversationProvider(client, "account-1").generateReply(
    {
      context: {
        ...context,
        structuredValues: { ...context.structuredValues, correctableMeals },
      },
      photos: [],
      lookups: noLookups,
      onText: () => {},
    },
    neverEnds(),
  );
  return requests[0]?.body;
};

const answerWith = (answered: { corrections?: unknown; repeatedMeals?: unknown }) => {
  const stub = stubAnthropicApi(async (signal) =>
    replyWithTextStream(
      [
        JSON.stringify({
          body: "半分にしますね。",
          mealIds: [mealId],
          repeatedMeals: [],
          corrections: [],
          ...answered,
        }),
      ],
      endTurn,
      signal,
    ),
  );
  return createAnthropicConversationProvider(stub.client, "account-1").generateReply(
    { context, photos: [], lookups: noLookups, onText: () => {} },
    neverEnds(),
  );
};
