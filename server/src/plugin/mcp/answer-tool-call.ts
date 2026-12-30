import type { CallToolResult } from "@modelcontextprotocol/server";
import { captureException } from "@sentry/cloudflare";
import type { ToolContext } from "./tool-context";

export type ToolAnswer<TContent> = Pick<CallToolResult, "content" | "_meta"> &
  ({ isError: true } | { isError?: never; structuredContent: TContent });

// 引数と返事は記録の中身なので、ログには道具の名前と成否だけを出す
export const answerToolCall = async <TContent>(
  { accountId }: ToolContext,
  tool: string,
  answer: () => Promise<ToolAnswer<TContent>>,
): Promise<ToolAnswer<TContent>> => {
  const startedAt = Date.now();
  const log = (outcome: { succeeded: boolean; error: string | undefined }) => {
    console.log({
      accountId,
      route: "plugin_tool",
      tool,
      ...outcome,
      durationMs: Date.now() - startedAt,
    });
  };
  try {
    const answered = await answer();
    log({ succeeded: answered.isError !== true, error: undefined });
    return answered;
  } catch (error) {
    // SDK は投げた例外の文をそのまま相手に返し、Sentry にも届かないので、ここで受ける
    captureException(error);
    log({ succeeded: false, error: error instanceof Error ? error.name : undefined });
    return failTool(
      "nu-tori の不具合で、終わったか分からない。少し待って、同じ引数（requestId も同じ）でやり直す。二重には記録されない。",
    );
  }
};

export const succeedTool = <TContent>(
  structuredContent: TContent,
  text: string,
): ToolAnswer<TContent> => ({ structuredContent, content: [{ type: "text", text }] });

export const failTool = (text: string): ToolAnswer<never> => ({
  isError: true,
  content: [{ type: "text", text }],
});
