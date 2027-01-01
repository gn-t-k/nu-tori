import { R } from "@praha/byethrow";
import { vi } from "vitest";
import type { RecordId } from "../../../domain/record-id";
import type { CachedTokenUsage, TokenUsage } from "../../../domain/token-usage";
import type { PersonalNote } from "../../../personal-note/domain/personal-note";
import type {
  ClassificationLabel,
  ConversationProvider,
  ReadPersonalNoteChange,
} from "../../domain/conversation-provider";
import type { LlmCallError } from "../../../domain/llm-call-error";
import type { MealCorrectionAnswer } from "../../domain/meal-correction-answer";
import type { MealRepeatAnswer } from "../../domain/meal-repeat-answer";
import type { ReplyContext } from "../../domain/reply-context";
import type { ReplyLookups } from "../../domain/reply-lookups";
import * as module from "./index";

type FakeReply = {
  body: string;
  mealIds: readonly RecordId[];
  corrections?: readonly MealCorrectionAnswer[];
  repeatedMeals?: readonly MealRepeatAnswer[];
  textDeltas?: readonly string[];
};

type FakeReplies = {
  classification: ClassificationLabel | ((body: string) => ClassificationLabel);
  photoClassification: ClassificationLabel;
  classificationUsage: TokenUsage;
  reply:
    | FakeReply
    | ((context: ReplyContext, lookups: ReplyLookups) => FakeReply | Promise<FakeReply>);
  replyUsage: CachedTokenUsage;
  personalNoteChanges: (request: {
    body: string;
    notes: readonly PersonalNote[];
  }) => readonly ReadPersonalNoteChange[] | Promise<readonly ReadPersonalNoteChange[]>;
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
    classifyPhotos: vi.fn<ConversationProvider["classifyPhotos"]>(async () =>
      R.succeed({ label: replies.photoClassification, usage: replies.classificationUsage }),
    ),
    readPersonalNoteChanges: vi.fn<ConversationProvider["readPersonalNoteChanges"]>(
      async (request) =>
        R.succeed({
          changes: await replies.personalNoteChanges(request),
          usage: replies.classificationUsage,
        }),
    ),
    generateReply: vi.fn<ConversationProvider["generateReply"]>(
      async ({ context, lookups, onText }) => {
        const {
          body,
          mealIds,
          corrections = [],
          repeatedMeals = [],
          textDeltas,
        } = typeof replies.reply === "function"
          ? await replies.reply(context, lookups)
          : replies.reply;
        for (const text of textDeltas ?? [body]) {
          onText(text);
        }
        return R.succeed({ body, mealIds, corrections, repeatedMeals, usage: replies.replyUsage });
      },
    ),
  };
  return vi.spyOn(module, "createConversationProvider").mockReturnValue(provider);
};

export const mockCreateConversationProviderError = (
  failure:
    | {
        failingCall: "classify_sent_text" | "classify_photos" | "read_personal_note_changes";
        error: LlmCallError;
      }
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
    classifyPhotos: async () =>
      failure.failingCall === "classify_photos"
        ? R.fail(failure.error)
        : R.succeed({ label: "meal", usage: defaultReplies.classificationUsage }),
    readPersonalNoteChanges: async () =>
      failure.failingCall === "read_personal_note_changes"
        ? R.fail(failure.error)
        : R.succeed({ changes: [], usage: defaultReplies.classificationUsage }),
    generateReply: async ({ onText }) => {
      if (failure.failingCall !== "generate_reply") {
        onText(defaultReply.body);
        return R.succeed({
          ...defaultReply,
          corrections: [],
          repeatedMeals: [],
          usage: defaultReplies.replyUsage,
        });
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
  photoClassification: "meal",
  classificationUsage: { type: "uncached", inputTokens: 120, outputTokens: 4 },
  reply: defaultReply,
  replyUsage: {
    type: "cached",
    inputTokens: 2400,
    outputTokens: 180,
    cacheCreationInputTokens: 2000,
    cacheReadInputTokens: 300,
  },
  personalNoteChanges: () => [],
};
