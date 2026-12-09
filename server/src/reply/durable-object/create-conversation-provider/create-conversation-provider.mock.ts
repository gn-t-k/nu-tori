import { R } from "@praha/byethrow";
import { vi } from "vitest";
import type { RecordId } from "../../../domain/record-id";
import type { CachedTokenUsage, TokenUsage } from "../../../domain/token-usage";
import type { ClassificationLabel, ConversationProvider } from "../../domain/conversation-provider";
import type { LlmCallError } from "../../../domain/llm-call-error";
import type { ReplyContext } from "../../domain/reply-context";
import * as module from "./index";

type FakeReply = { body: string; mealIds: readonly RecordId[]; textDeltas?: readonly string[] };

type FakeReplies = {
  classification: ClassificationLabel | ((body: string) => ClassificationLabel);
  classificationUsage: TokenUsage;
  reply: FakeReply | ((context: ReplyContext) => FakeReply);
  replyUsage: CachedTokenUsage;
};

export const mockCreateConversationProviderOk = (overrides?: Partial<FakeReplies>) => {
  const replies: FakeReplies = { ...defaultReplies, ...overrides };
  const provider: ConversationProvider = {
    classifySentText: vi.fn<ConversationProvider["classifySentText"]>(async ({ body }) =>
      R.succeed({
        label:
          typeof replies.classification === "function"
            ? replies.classification(body)
            : replies.classification,
        usage: replies.classificationUsage,
      }),
    ),
    generateReply: vi.fn<ConversationProvider["generateReply"]>(async ({ context, onText }) => {
      const { body, mealIds, textDeltas } =
        typeof replies.reply === "function" ? replies.reply(context) : replies.reply;
      for (const text of textDeltas ?? [body]) {
        onText(text);
      }
      return R.succeed({ body, mealIds, usage: replies.replyUsage });
    }),
  };
  return vi.spyOn(module, "createConversationProvider").mockReturnValue(provider);
};

export const mockCreateConversationProviderError = (
  failure:
    | { failingCall: "classify_sent_text"; error: LlmCallError }
    | {
        failingCall: "generate_reply";
        error: R.InferFailure<ConversationProvider["generateReply"]>;
        textDeltasBeforeFailure?: readonly string[];
      },
) => {
  const provider: ConversationProvider = {
    classifySentText: async () =>
      failure.failingCall === "classify_sent_text"
        ? R.fail(failure.error)
        : R.succeed({ label: "conversation", usage: defaultReplies.classificationUsage }),
    generateReply: async ({ onText }) => {
      if (failure.failingCall === "classify_sent_text") {
        onText(defaultReply.body);
        return R.succeed({ ...defaultReply, usage: defaultReplies.replyUsage });
      }
      for (const text of failure.textDeltasBeforeFailure ?? []) {
        onText(text);
      }
      return R.fail(failure.error);
    },
  };
  return vi.spyOn(module, "createConversationProvider").mockReturnValue(provider);
};

const defaultReply: FakeReply = {
  body: "お疲れさまです。今日の記録を見ながら、一緒に考えますね。",
  mealIds: [],
};

const defaultReplies: FakeReplies = {
  classification: "meal",
  classificationUsage: { type: "uncached", inputTokens: 120, outputTokens: 4 },
  reply: defaultReply,
  replyUsage: {
    type: "cached",
    inputTokens: 2400,
    outputTokens: 180,
    cacheCreationInputTokens: 2000,
    cacheReadInputTokens: 300,
  },
};
