import type { R } from "@praha/byethrow";
import type { RecordId } from "../../domain/record-id";
import type { CachedTokenUsage, TokenUsage } from "../../domain/token-usage";
import type { LlmCallBadRequestError } from "../../domain/llm-call-bad-request-error";
import type { LlmCallError } from "../../domain/llm-call-error";
import type { LlmCallInvalidResponseError } from "../../domain/llm-call-invalid-response-error";
import type { LlmCallTimedOutError } from "../../domain/llm-call-timed-out-error";
import type { MealEstimationProgress } from "../../meal/domain/meal-contents";
import type { RecentMealDay } from "../../meal/domain/select-recent-meals";
import type { MealCorrectionAnswer } from "./meal-correction-answer";
import type { MealRepeatAnswer } from "./meal-repeat-answer";
import type { ReplyContext } from "./reply-context";
import type { ReplyLookups } from "./reply-lookups";

import type { PersonalNote } from "../../personal-note/domain/personal-note";

export type ConversationProvider = {
  classifySentText: (request: {
    body: string;
    recentMeals: readonly ClassificationMeal[];
  }) => R.ResultAsync<ClassificationResult, LlmCallError>;
  classifyPhotos: (request: {
    photos: readonly ArrayBuffer[];
    caption: string | undefined;
  }) => R.ResultAsync<ClassificationResult, LlmCallError>;
  readPersonalNoteChanges: (request: {
    body: string;
    notes: readonly PersonalNote[];
  }) => R.ResultAsync<PersonalNoteChangesResult, LlmCallError>;
  generateReply: (
    request: {
      context: ReplyContext;
      photos: readonly ArrayBuffer[];
      lookups: ReplyLookups;
      // 渡した文をつなぐと、成功したときの body になる
      onText: (text: string) => void;
    },
    signal: AbortSignal,
  ) => R.ResultAsync<
    GeneratedReply,
    LlmCallError | LlmCallBadRequestError | LlmCallTimedOutError | LlmCallInvalidResponseError
  >;
};

export type ClassificationMeal = {
  day: RecentMealDay;
  eatenAt: string;
  estimation: MealEstimationProgress;
  dishes: readonly { name: string; ingredientNames: readonly string[] }[];
};

export type ClassificationResult = {
  label: ClassificationLabel;
  usage: TokenUsage;
};

export type ClassificationLabel = "meal" | "conversation" | "unsure";

export type PersonalNoteChangesResult = {
  changes: readonly ReadPersonalNoteChange[];
  usage: TokenUsage;
};

export type ReadPersonalNoteChange =
  | { type: "add"; body: string }
  | { type: "replace"; noteId: RecordId; body: string }
  | { type: "remove"; noteId: RecordId }
  | { type: "ask"; body: string };

export type GeneratedReply = {
  body: string;
  mealIds: readonly RecordId[];
  corrections: readonly MealCorrectionAnswer[];
  repeatedMeals: readonly MealRepeatAnswer[];
  usage: CachedTokenUsage;
};
