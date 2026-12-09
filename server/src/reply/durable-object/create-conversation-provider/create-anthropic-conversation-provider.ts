import type Anthropic from "@anthropic-ai/sdk";
import { computeSha256Hex } from "../../../domain/compute-sha256-hex";
import type { ConversationProvider } from "../../domain/conversation-provider";
import { classifyWithHaiku } from "./classify-with-haiku";
import { generateReplyWithSonnet } from "./generate-reply-with-sonnet";

export const createAnthropicConversationProvider = (
  client: Anthropic,
  accountId: string,
): ConversationProvider => {
  // 提供元の濫用の検知に使う識別子。アカウント ID は元に戻せない形（SHA-256）にして渡す
  const userId = computeSha256Hex(accountId);
  return {
    classifySentText: async ({ body }) => classifyWithHaiku(client, await userId, body),
    generateReply: async (request, signal) =>
      generateReplyWithSonnet(client, await userId, request, signal),
  };
};
