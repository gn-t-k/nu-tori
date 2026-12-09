import type { UnifiedConfig } from "promptfoo";
import { listReferableMealIds } from "../../src/reply/domain/list-referable-meal-ids";
import { renderReplyContext } from "../../src/reply/domain/render-reply-context";
import { replyEvalCases } from "./reply-eval-cases";
import { commonRubric } from "./common-rubric";
import { replyMaxLength } from "./reply-max-length";
import { gradingPrompt } from "./grading-prompt";
import type { ReplyShapeConfig } from "./judge-reply-shape";

const config: Partial<UnifiedConfig> = {
  description: "返事の指示の評価（Claude Sonnet 5.5）",
  prompts: ["{{caseId}}"],
  providers: [{ id: "file://sonnet-reply-provider.ts", label: "sonnet" }],
  defaultTest: {
    options: { provider: "file://judge-provider.ts", rubricPrompt: gradingPrompt },
  },
  tests: replyEvalCases.map(({ id, context, rubric, expectedMealIds }) => {
    const shape: ReplyShapeConfig = {
      maxLength: replyMaxLength,
      referableMealIds: [...listReferableMealIds(context)],
      expectedMealIds,
    };
    return {
      description: id,
      vars: {
        caseId: id,
        contextText: renderReplyContext(context)
          .map(({ text }) => text)
          .join("\n\n"),
      },
      assert: [
        ...[...commonRubric, ...rubric].map((value) => ({ type: "llm-rubric" as const, value })),
        {
          type: "javascript" as const,
          value: "file://judge-reply-shape/judge-reply-shape.ts:judgeReplyShape",
          config: shape,
        },
      ],
    };
  }),
};

export default config;
