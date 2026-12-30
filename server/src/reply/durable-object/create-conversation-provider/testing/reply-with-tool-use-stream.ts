import { sse } from "./sse";

export const replyWithToolUseStream = ({
  text,
  toolUses,
}: {
  text?: string;
  toolUses: readonly { id: string; name?: string; input: unknown }[];
}): Response => {
  const blocks = [
    {
      start: { type: "thinking", thinking: "", signature: "" },
      deltas: [{ type: "signature_delta", signature: "signature-1" }],
    },
    ...(text === undefined
      ? []
      : [{ start: { type: "text", text: "" }, deltas: [{ type: "text_delta", text }] }]),
    ...toolUses.map(({ id, name = "search_meals", input }) => {
      const json = JSON.stringify(input);
      return {
        start: { type: "tool_use", id, name, input: {} },
        deltas: [json.slice(0, 10), json.slice(10)].map((partial) => ({
          type: "input_json_delta",
          partial_json: partial,
        })),
      };
    }),
  ];
  return new Response(
    [
      sse("message_start", {
        type: "message_start",
        message: {
          id: "msg_test",
          type: "message",
          role: "assistant",
          model: "claude-sonnet-5-5",
          content: [],
          stop_reason: null,
          stop_sequence: null,
          usage: {
            input_tokens: 100,
            output_tokens: 1,
            cache_creation_input_tokens: 10,
            cache_read_input_tokens: 1000,
          },
        },
      }),
      ...blocks.flatMap(({ start, deltas }, index) => [
        sse("content_block_start", { type: "content_block_start", index, content_block: start }),
        ...deltas.map((delta) =>
          sse("content_block_delta", { type: "content_block_delta", index, delta }),
        ),
        sse("content_block_stop", { type: "content_block_stop", index }),
      ]),
      sse("message_delta", {
        type: "message_delta",
        delta: { stop_reason: "tool_use", stop_sequence: null },
        usage: { output_tokens: 20 },
      }),
      sse("message_stop", { type: "message_stop" }),
    ].join(""),
    { headers: { "content-type": "text/event-stream" } },
  );
};
