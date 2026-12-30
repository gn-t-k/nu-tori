import type Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import type { ReplyContext } from "../../domain/reply-context";
import type { ReplyLookups } from "../../domain/reply-lookups";
import { renderReplyContext } from "../../domain/render-reply-context";
import { createReplyInstructions } from "./create-reply-instructions";
import { listReplyTools } from "./run-reply-tool";
import {
  sonnetReplyOutputSchema,
  sonnetReplyOutputSchemaWithMealCorrections,
} from "./sonnet-reply-output-schema";

// キャッシュは印の所までの前が同じときだけ当たる。どの返事でも同じツールと指示、末尾にだけ足す窓、調べたあとの呼び出しでも変わらないメッセージの終わり（全体の cache_control が付ける）に印を置く
export const createSonnetReplyRequest = (
  context: ReplyContext,
  lookups: Pick<ReplyLookups, "findShopItems">,
): Anthropic.MessageCreateParamsStreaming => ({
  model: "claude-sonnet-5-5",
  max_tokens: 4096,
  cache_control: { type: "ephemeral" },
  // 思考を切ると（between_tools）、ツールを呼ぶ前に決まった形の答えを書き始め、body が空の返事を返すことがある（#1438 の試作で4回中2〜4回）
  thinking: { type: "adaptive" },
  tools: listReplyTools(lookups),
  system: [
    {
      type: "text",
      text: createReplyInstructions({
        showsMealCorrections: showsMealCorrections(context),
        looksUpShops: lookups.findShopItems !== undefined,
      }),
      cache_control: { type: "ephemeral" },
    },
  ],
  messages: [
    {
      role: "user",
      content: renderReplyContext(context).map(({ kind, text }, index, blocks) =>
        kind === "window" && blocks[index + 1]?.kind !== "window"
          ? { type: "text", text, cache_control: { type: "ephemeral" } }
          : { type: "text", text },
      ),
    },
  ],
  output_config: {
    effort: "low",
    format: zodOutputFormat(
      showsMealCorrections(context)
        ? sonnetReplyOutputSchemaWithMealCorrections
        : sonnetReplyOutputSchema,
    ),
  },
  stream: true,
});

const showsMealCorrections = ({ structuredValues }: ReplyContext): boolean =>
  structuredValues.correctableMeals !== undefined;
