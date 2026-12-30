import { z } from "zod";
import type { AiUsage } from "../domain/compute-ai-cost";

export type AiBlock = { type: string } & Record<string, unknown>;

export type AiReply = {
  content: AiBlock[];
  stopReason?: string;
  usage?: Partial<AiUsage>;
};

export type AiRequest = z.infer<typeof requestSchema>;

const requestSchema = z.looseObject({
  model: z.string(),
  stream: z.boolean().optional(),
  system: z.string(),
  tools: z.array(z.looseObject({ name: z.string() })).optional(),
  messages: z.array(
    z.object({
      role: z.string(),
      content: z.union([z.string(), z.array(z.looseObject({ type: z.string() }))]),
    }),
  ),
});

export const answerAsAi = async (
  body: BodyInit | null | undefined,
  think: (request: AiRequest) => AiReply | Promise<AiReply>,
): Promise<Response> => {
  const request = requestSchema.parse(JSON.parse(await new Response(body).text()));
  const reply = await think(request);
  return request.stream === true ? stream(reply) : Response.json(toMessage(reply));
};

export const text = (value: string): AiBlock => ({ type: "text", text: value });

export const callTool = (name: string, input: unknown): AiBlock => {
  toolCallCount += 1;
  return { type: "tool_use", id: `toolu_${toolCallCount}`, name, input };
};
let toolCallCount = 0;

const toMessage = ({ content, stopReason = "end_turn", usage = {} }: AiReply) => ({
  id: "msg_test",
  type: "message",
  role: "assistant",
  model: "claude-haiku-5-5",
  content: [{ type: "thinking", thinking: "", signature: "test" }, ...content],
  stop_reason: stopReason,
  stop_sequence: null,
  usage: {
    input_tokens: usage.inputTokens ?? 1000,
    cache_read_input_tokens: usage.cacheReadInputTokens ?? 0,
    cache_creation_input_tokens: usage.cacheCreationInputTokens ?? 0,
    output_tokens: usage.outputTokens ?? 100,
    server_tool_use: { web_search_requests: usage.webSearchCount ?? 0 },
  },
});

const stream = (reply: AiReply): Response => {
  const { content, stop_reason, usage, ...message } = toMessage(reply);
  const events = [
    {
      type: "message_start",
      message: {
        ...message,
        content: [],
        stop_reason: null,
        usage: { ...usage, output_tokens: 0 },
      },
    },
    ...content.flatMap((block, index) => [
      {
        type: "content_block_start",
        index,
        content_block: block.type === "text" ? { type: "text", text: "" } : block,
      },
      ...("text" in block
        ? [
            {
              type: "content_block_delta",
              index,
              delta: { type: "text_delta", text: block["text"] },
            },
          ]
        : []),
      { type: "content_block_stop", index },
    ]),
    { type: "message_delta", delta: { stop_reason, stop_sequence: null }, usage },
    { type: "message_stop" },
  ];
  return new Response(
    events.map((event) => `event: ${event.type}\ndata: ${JSON.stringify(event)}\n\n`).join(""),
    { headers: { "Content-Type": "text/event-stream" } },
  );
};
