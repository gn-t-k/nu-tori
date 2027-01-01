import type Anthropic from "@anthropic-ai/sdk";
import { R } from "@praha/byethrow";
import { catchAnthropicFailure } from "../../../durable-object/anthropic/catch-anthropic-failure";
import { parseJson } from "../../../durable-object/anthropic/parse-json";
import type { CachedTokenUsage } from "../../../domain/token-usage";
import type { ConversationProvider, GeneratedReply } from "../../domain/conversation-provider";
import { LlmCallError } from "../../../domain/llm-call-error";
import { LlmCallInvalidResponseError } from "../../../domain/llm-call-invalid-response-error";
import { LlmCallTimedOutError } from "../../../domain/llm-call-timed-out-error";
import type { ReplyLookups } from "../../domain/reply-lookups";
import { createSonnetReplyRequest } from "./create-sonnet-reply-request";
import { readStreamedReplyBody } from "./read-streamed-reply-body";
import { runReplyTool } from "./run-reply-tool";
import { sonnetReplyAnswerSchema } from "./sonnet-reply-output-schema";

export const generateReplyWithSonnet = (
  client: Anthropic,
  userId: string,
  { context, photos, lookups, onText }: Parameters<ConversationProvider["generateReply"]>[0],
  signal: AbortSignal,
): GeneratingReply => {
  const request = {
    ...createSonnetReplyRequest({ context, photos }, lookups),
    metadata: { user_id: userId },
  };
  const converse = (
    messages: readonly Anthropic.MessageParam[],
    lookupRounds: number,
    spent: CachedTokenUsage,
  ): GeneratingReply =>
    R.pipe(
      // 流している途中のエラーも提供元の失敗にするため、流れを読み終えるまでを1つの呼び出しとして包む
      catchAnthropicFailure(
        client.messages
          .create(
            {
              ...request,
              messages: [...messages],
              ...(lookupRounds === maximumLookupRounds ? { tool_choice: { type: "none" } } : {}),
            },
            { signal },
          )
          .then(async (stream) => readStream(stream, onText)),
      ),
      R.andThen(async (streamed) => {
        // 流している途中で signal が切れると、SDK は失敗にせず流れを終える
        if (signal.aborted) {
          return R.fail(new LlmCallTimedOutError());
        }
        const usage = addUsage(spent, streamed.usage);
        return streamed.stopReason === "tool_use" && streamed.passedBody === ""
          ? converse(
              [...messages, ...(await lookUp(lookups, streamed.content))],
              lookupRounds + 1,
              usage,
            )
          : readReply({ ...streamed, usage }, onText);
      }),
    );
  return converse(request.messages, 0, noUsage);
};

type GeneratingReply = R.ResultAsync<
  GeneratedReply,
  R.InferFailure<ConversationProvider["generateReply"]>
>;

const maximumLookupRounds = 3;

const lookUp = async (
  lookups: ReplyLookups,
  content: readonly Anthropic.ContentBlock[],
): Promise<Anthropic.MessageParam[]> => [
  // 思考の塊は変えずに返す。空の文の塊は提供元が受け付けない
  {
    role: "assistant",
    content: content.filter((block) => block.type !== "text" || block.text !== ""),
  },
  {
    role: "user",
    content: await Promise.all(
      content
        .filter((block) => block.type === "tool_use")
        .map((toolUse) => runReplyTool(lookups, toolUse)),
    ),
  },
];

const noUsage: CachedTokenUsage = {
  type: "cached",
  inputTokens: 0,
  outputTokens: 0,
  cacheCreationInputTokens: 0,
  cacheReadInputTokens: 0,
};

const addUsage = (a: CachedTokenUsage, b: CachedTokenUsage): CachedTokenUsage => ({
  type: "cached",
  inputTokens: a.inputTokens + b.inputTokens,
  outputTokens: a.outputTokens + b.outputTokens,
  cacheCreationInputTokens: a.cacheCreationInputTokens + b.cacheCreationInputTokens,
  cacheReadInputTokens: a.cacheReadInputTokens + b.cacheReadInputTokens,
});

type StreamedMessage = {
  content: Anthropic.ContentBlock[];
  text: string;
  passedBody: string;
  stopReason: Anthropic.StopReason | null;
  usage: CachedTokenUsage;
};

const readStream = async (
  stream: AsyncIterable<Anthropic.RawMessageStreamEvent>,
  onText: (text: string) => void,
): Promise<StreamedMessage> => {
  const streamed: StreamedMessage = {
    content: [],
    text: "",
    passedBody: "",
    stopReason: null,
    usage: { ...noUsage },
  };
  let toolInputJson = "";
  for await (const event of stream) {
    if (event.type === "message_start") {
      streamed.usage.inputTokens = event.message.usage.input_tokens;
      streamed.usage.cacheCreationInputTokens =
        event.message.usage.cache_creation_input_tokens ?? 0;
      streamed.usage.cacheReadInputTokens = event.message.usage.cache_read_input_tokens ?? 0;
    }
    if (event.type === "message_delta") {
      streamed.stopReason = event.delta.stop_reason;
      streamed.usage.outputTokens = event.usage.output_tokens;
    }
    if (event.type === "content_block_start") {
      streamed.content.push(event.content_block);
      toolInputJson = "";
    }
    const block = streamed.content.at(-1);
    if (event.type === "content_block_delta" && block !== undefined) {
      applyDelta(block, event.delta);
      if (event.delta.type === "input_json_delta") {
        toolInputJson += event.delta.partial_json;
      }
    }
    if (event.type === "content_block_stop" && block?.type === "tool_use") {
      block.input = parseJson(toolInputJson) ?? {};
    }
    if (event.type === "content_block_delta" && event.delta.type === "text_delta") {
      streamed.text += event.delta.text;
      const body = readStreamedReplyBody(streamed.text);
      if (body !== undefined && body.length > streamed.passedBody.length) {
        onText(body.slice(streamed.passedBody.length));
        streamed.passedBody = body;
      }
    }
  }
  return streamed;
};

const applyDelta = (block: Anthropic.ContentBlock, delta: Anthropic.RawContentBlockDelta): void => {
  if (block.type === "text" && delta.type === "text_delta") {
    block.text += delta.text;
  }
  if (block.type === "thinking" && delta.type === "thinking_delta") {
    block.thinking += delta.thinking;
  }
  if (block.type === "thinking" && delta.type === "signature_delta") {
    block.signature = delta.signature;
  }
};

// 出力の上限で切れた応答と、答えなかった応答は、構造化出力が途中で終わっていたり空だったりする。
const readReply = (
  { text, passedBody, stopReason, usage }: StreamedMessage,
  onText: (text: string) => void,
): R.Result<GeneratedReply, LlmCallError | LlmCallInvalidResponseError> => {
  if (stopReason === null) {
    return R.fail(new LlmCallError({ errorType: "stream_ended" }));
  }
  if (stopReason !== "end_turn") {
    return R.fail(new LlmCallInvalidResponseError({ usage }));
  }
  const parsed = sonnetReplyAnswerSchema.safeParse(parseJson(text));
  if (!parsed.success) {
    return R.fail(new LlmCallInvalidResponseError({ usage }));
  }
  const rest = parsed.data.body.slice(passedBody.length);
  if (rest.length > 0) {
    onText(rest);
  }
  return R.succeed({ ...parsed.data, usage });
};
