import type Anthropic from "@anthropic-ai/sdk";
import { computeSha256Hex } from "../../../domain/compute-sha256-hex";
import type { ConversationProvider } from "../../domain/conversation-provider";
import { classifyWithHaiku } from "./classify-with-haiku";
import { createHaikuClassificationRequest } from "./create-haiku-classification-request";
import { createHaikuPhotoClassificationRequest } from "./create-haiku-photo-classification-request";
import { generateReplyWithSonnet } from "./generate-reply-with-sonnet";
import { readPersonalNoteChangesWithHaiku } from "./read-personal-note-changes-with-haiku";

// 読み分けは Haiku 5.5（#423）、返事は Sonnet 5.5 を流す形で呼ぶ（#419 の「返事を作る」）
export const createAnthropicConversationProvider = (
  client: Anthropic,
  accountId: string,
): ConversationProvider => {
  // 提供元の濫用の検知に使う識別子。アカウント ID は元に戻せない形（SHA-256）にして渡す
  const userId = computeSha256Hex(accountId);
  return {
    classifySentText: async (request) =>
      classifyWithHaiku(client, await userId, createHaikuClassificationRequest(request)),
    classifyPhotos: async (request) =>
      classifyWithHaiku(client, await userId, createHaikuPhotoClassificationRequest(request)),
    readPersonalNoteChanges: async (request) =>
      readPersonalNoteChangesWithHaiku(client, await userId, request),
    generateReply: async (request, signal) =>
      generateReplyWithSonnet(client, await userId, request, signal),
  };
};
