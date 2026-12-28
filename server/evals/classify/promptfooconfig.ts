import type { UnifiedConfig } from "promptfoo";
import { classificationEvalCases } from "./classification-eval-cases";
import { describeClassificationCase } from "./describe-classification-case";
import type { ClassificationErrorKind } from "./judge-classification-error";

const config: Partial<UnifiedConfig> = {
  description: "読み分けの評価（Claude Haiku 5.5）",
  prompts: ["{{text}}"],
  providers: [{ id: "file://haiku-provider.ts", label: "haiku" }],
  tests: classificationEvalCases.map(({ vars }) => ({
    description: describeClassificationCase(vars),
    vars,
  })),
  defaultTest: {
    assert: (["meal_as_chat", "chat_as_meal"] as const satisfies ClassificationErrorKind[]).map(
      (error) => ({
        type: "javascript" as const,
        value:
          "file://judge-classification-error/judge-classification-error.ts:judgeClassificationError",
        weight: 0,
        metric: error,
        config: { error },
      }),
    ),
  },
};

export default config;
