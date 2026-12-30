import type Anthropic from "@anthropic-ai/sdk";
import type { PageLink } from "../../../source-worker/opened-page";
import type { AiAnswer, PermitCall } from "../../domain/menu-researcher";
import { estimateUsage } from "./estimate-usage";
import { model } from "./model";
import { readUsage } from "./read-usage";
import { settleFailedCall } from "./settle-failed-call";

// 検索の結果は1回で1万トークンを超え、会話に残すと次の番からも毎回読まれるので、別の会話で検索し、題と URL だけを取り出す
export const searchSite = async (
  client: Anthropic,
  { domains, words }: { domains: readonly string[]; words: string },
  { permitCall, signal }: { permitCall: PermitCall; signal: AbortSignal },
): Promise<AiAnswer<PageLink[]>> => {
  const record = await permitCall(
    estimateUsage({
      characters: maximumResultCharacters,
      maximumOutputTokens: maximumTokens,
      webSearchCount: 1,
    }),
  );
  if (record === undefined) return { result: "stopped" };
  return client.messages
    .create(
      {
        model,
        max_tokens: maximumTokens,
        output_config: { effort: "low" },
        system: "渡された語で web_search を1度だけ使い、そのあとは「済」とだけ書く。",
        tools: [
          {
            type: "web_search_20260318",
            name: "web_search",
            max_uses: 1,
            allowed_domains: [...domains],
            allowed_callers: ["direct"],
          },
        ],
        messages: [{ role: "user", content: words }],
      },
      { signal },
    )
    .then(
      async ({ usage, content }): Promise<AiAnswer<PageLink[]>> => {
        await record(readUsage(usage));
        return { result: "answered", value: content.flatMap(listFoundPages) };
      },
      async (error: unknown) => ({
        result: "failed",
        errorType: await settleFailedCall(error, record),
      }),
    );
};

const maximumTokens = 1000;
const maximumResultCharacters = 30_000;

const listFoundPages = (block: Anthropic.ContentBlock): PageLink[] =>
  block.type === "web_search_tool_result" && Array.isArray(block.content)
    ? block.content.map(({ title, url }) => ({ text: title, url }))
    : [];
