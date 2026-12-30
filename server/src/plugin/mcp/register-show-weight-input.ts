import type { McpServer } from "@modelcontextprotocol/server";
import { z } from "zod";
import { generateRecordId } from "../../domain/record-id";
import { getAccountDurableObject } from "../../durable-object/get-account-durable-object";
import { answerToolCall, succeedTool } from "./answer-tool-call";
import { describeTool } from "./describe-tool";
import { describeWeight, toWeightContent, weightSchema } from "./weight-content";
import type { ToolContext } from "./tool-context";

const weightCardUri = "ui://nu-tori/weight-card.html";
const weightCardMeta = {
  ui: { csp: { connectDomains: [], resourceDomains: [] }, prefersBorder: true },
};

export const registerShowWeightInput = (server: McpServer, context: ToolContext) => {
  server.registerResource(
    "weight-card",
    weightCardUri,
    {
      title: "体重の入力カード",
      mimeType: "text/html;profile=mcp-app",
      _meta: weightCardMeta,
    },
    async ({ href }) => {
      // OpenAPI の文書を書き出す Node は .html を読み込めないので、ここで読む
      const { default: text } = await import("../weight-card/bundled-weight-card.html");
      return {
        contents: [
          { uri: href, mimeType: "text/html;profile=mcp-app", text, _meta: weightCardMeta },
        ],
      };
    },
  );
  server.registerTool(
    "show_weight_input",
    {
      ...describeTool("体重の入力カードを出す", "read"),
      description: `使う人が体重を入れて記録できるカードを、チャットに出す。
- 体重を記録したいと言われて、数字がまだ無いときに使う。数字が言われていれば record_weight を使う。
- 記録は、使う人がカードのボタンで行う。`,
      outputSchema: z.object({
        requestId: z.string().describe("カードが記録に使う値"),
        previousWeight: weightSchema.nullable(),
      }),
      _meta: { ui: { resourceUri: weightCardUri, visibility: ["model"] } },
    },
    () =>
      answerToolCall(context, "show_weight_input", async () => {
        const { result } = await getAccountDurableObject(context.env, context.accountId).readToday(
          new Date(),
        );
        const previousWeight = toWeightContent(result);
        return succeedTool(
          { requestId: generateRecordId(), previousWeight },
          [
            "体重の入力カードを出した。まだ記録していない。使う人がカードで記録する。カードが出ない環境では、体重を聞いて record_weight で記録する。",
            describeWeight(previousWeight),
          ].join("\n"),
        );
      }),
  );
};
