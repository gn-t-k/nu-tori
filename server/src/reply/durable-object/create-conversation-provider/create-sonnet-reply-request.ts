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

// 窓の塊のあとにキャッシュの印を付け、ツールと指示と窓をキャッシュから読ませる（窓は末尾にだけ足していくので、次の返事でも前が同じになる）。
export const createSonnetReplyRequest = (
  context: ReplyContext,
  lookups: Pick<ReplyLookups, "findShopItems">,
): Anthropic.MessageCreateParamsStreaming => ({
  model: "claude-sonnet-5-5",
  max_tokens: 4096,
  // 思考を切ると（between_tools）、ツールを呼ぶ前に決まった形の答えを書き始め、body が空の返事を返すことがある（#1438 の試作で4回中2〜4回）
  thinking: { type: "adaptive" },
  tools: listReplyTools(lookups),
  system: createReplyInstructions({
    showsMealCorrections: showsMealCorrections(context),
    looksUpShops: lookups.findShopItems !== undefined,
  }),
  messages: [
    {
      role: "user",
      content: renderReplyContext(context).map(({ kind, text }) =>
        kind === "window"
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
