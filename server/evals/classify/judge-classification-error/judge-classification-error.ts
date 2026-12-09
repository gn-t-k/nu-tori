import { match } from "ts-pattern";
import type { ClassificationLabel } from "../../../src/reply/domain/conversation-provider";

export const judgeClassificationError = (
  output: ClassificationLabel,
  context: {
    vars: { expected: "meal" | "chat" };
    config: { error: ClassificationErrorKind };
  },
): { pass: true; score: 0 | 1; reason: string } => {
  const { error } = context.config;
  // 決めかねるは会話にする（#419 の「決めかねたとき」）
  const read = output === "meal" ? "meal" : "chat";
  const wrong = match(error)
    .with("meal_as_chat", () => context.vars.expected === "meal" && read === "chat")
    .with("chat_as_meal", () => context.vars.expected === "chat" && read === "meal")
    .exhaustive();
  return { pass: true, score: wrong ? 1 : 0, reason: error };
};

export type ClassificationErrorKind = "meal_as_chat" | "chat_as_meal";
