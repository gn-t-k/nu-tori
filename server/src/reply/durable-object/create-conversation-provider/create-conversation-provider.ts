import Anthropic from "@anthropic-ai/sdk";
import type { ConversationProvider } from "../../domain/conversation-provider";
import { createAnthropicConversationProvider } from "./create-anthropic-conversation-provider";

export const createConversationProvider = (env: Env, accountId: string): ConversationProvider =>
  createAnthropicConversationProvider(
    new Anthropic({ apiKey: env.ANTHROPIC_API_KEY, maxRetries: 0 }),
    accountId,
  );
