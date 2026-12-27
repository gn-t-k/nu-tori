import type Anthropic from "@anthropic-ai/sdk";
import type { MealFeedbackRequest } from "../../domain/meal-feedback-request";
import type { MealFeedbackTopic } from "../../domain/meal-feedback-topic";
import { feedbackInstructions } from "./feedback-instructions";

export const createSonnetFeedbackRequest = ({
  topic,
  facts,
  recentBodies,
  personalNotes,
  dishNames,
}: MealFeedbackRequest): Anthropic.MessageCreateParamsNonStreaming => ({
  model: "claude-sonnet-5-6",
  max_tokens: 2048,
  system: feedbackInstructions,
  messages: [
    {
      role: "user",
      content: [
        `話題: ${topicLabels[topic]}`,
        `事実:\n${toBullets(facts)}`,
        ...(recentBodies.length === 0
          ? []
          : [`最近出したひとこと（同じ言い回しは避ける）:\n${toBullets(recentBodies)}`]),
        ...(personalNotes.length === 0
          ? []
          : [
              `いまの食事の料理: ${dishNames.join("、")}`,
              `この人の事情や好み:\n${toBullets(personalNotes)}`,
            ]),
      ].join("\n\n"),
    },
  ],
  output_config: { effort: "low" },
});

const topicLabels: Record<MealFeedbackTopic, string> = {
  persistent_imbalance: "続いている偏り",
  day_summary: "1日のまとめ",
  remaining_energy: "次の食事に使える量",
  previous_meal_comparison: "前の食事との違い",
  energy_breakdown: "カロリーの出どころ",
};

const toBullets = (lines: readonly string[]): string => lines.map((line) => `- ${line}`).join("\n");
