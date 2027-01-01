import type Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import type { ReplyContext } from "../../domain/reply-context";
import type { ReplyLookups } from "../../domain/reply-lookups";
import { renderReplyContext } from "../../domain/render-reply-context";
import { createReplyInstructions } from "./create-reply-instructions";
import { toPhotoBlocks } from "./to-photo-blocks";
import { listReplyTools } from "./run-reply-tool";
import {
  sonnetReplyOutputSchema,
  sonnetReplyOutputSchemaWithMealCorrections,
} from "./sonnet-reply-output-schema";

export const createSonnetReplyRequest = (
  { context, photos }: { context: ReplyContext; photos: readonly ArrayBuffer[] },
  lookups: Pick<ReplyLookups, "findShopItems">,
): Anthropic.MessageCreateParamsStreaming => ({
  model: "claude-sonnet-5-5",
  max_tokens: 4096,
  // 最上位の印は、提供元がメッセージの最後の塊に付ける。ツールで調べたあとの呼び出しに、前の呼び出しの分を読ませる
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
      content: [
        ...renderReplyContext(context).map(
          ({ kind, text }, index, blocks): Anthropic.TextBlockParam =>
            kind === "window" && blocks[index + 1]?.kind !== "window"
              ? { type: "text", text, cache_control: { type: "ephemeral" } }
              : { type: "text", text },
        ),
        ...(photos.length === 0 || context.newUtterance.photoIds.length > 0
          ? []
          : [{ type: "text" as const, text: "この発言の少し前に送られた写真:" }]),
        ...(photos.length === 0 ? [] : toPhotoBlocks(photos)),
      ],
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
