import type { UnifiedConfig } from "promptfoo";
import { findAttachedPhotoIds } from "../../src/reply/domain/find-attached-photo-ids";
import { listReferableMealIds } from "../../src/reply/domain/list-referable-meal-ids";
import { renderReplyContext } from "../../src/reply/domain/render-reply-context";
import { appGuideWithMealCorrections } from "../../src/reply/durable-object/create-conversation-provider/app-guide";
import { findEvalPhotos } from "../photos/eval-photos";
import { replyEvalCases } from "./reply-eval-cases";
import { commonRubric } from "./common-rubric";
import { replyMaxLength } from "./reply-max-length";
import type { ReplyRubricConfig } from "./judge-reply-rubric";
import type { ReplyShapeConfig } from "./judge-reply-shape";

const config: Partial<UnifiedConfig> = {
  description: "返事の指示の評価（Claude Sonnet 5.5）",
  prompts: ["{{caseId}}"],
  providers: [{ id: "file://sonnet-reply-provider.ts", label: "sonnet" }],
  tests: replyEvalCases.map(({ id, scene, context, rubric, expectedMealIds, ...expected }) => {
    const shape: ReplyShapeConfig = {
      maxLength: expected.maxLength ?? replyMaxLength,
      referableMealIds: [...listReferableMealIds(context)],
      expectedMealIds,
      acceptedCorrections: expected.acceptedCorrections,
      acceptedRepeats: expected.acceptedRepeats ?? [[]],
    };
    const judged: ReplyRubricConfig = { rubric: [...commonRubric, ...rubric] };
    return {
      description: id,
      vars: {
        caseId: id,
        contextText: [
          ...renderReplyContext(context).map(({ text }) => text),
          ...(scene === "app_usage" ? [`アプリの説明:\n${appGuideWithMealCorrections}`] : []),
          ...findEvalPhotos(findAttachedPhotoIds(context)).map(
            ({ contents }) => `返事に付けた写真に写っているもの:\n${contents}`,
          ),
        ].join("\n\n"),
      },
      assert: [
        {
          type: "javascript" as const,
          value: "file://judge-reply-rubric/judge-reply-rubric.ts:judgeReplyRubric",
          config: judged,
        },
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
