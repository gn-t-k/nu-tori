import type { MealSuggestionReason } from "../meal-suggestion-reason";
import type { FeedbackSituation } from "./feedback-situation";

export const hasRecentSuggestion = (
  { previousFeedbacks }: Pick<FeedbackSituation, "previousFeedbacks">,
  reason: MealSuggestionReason,
): boolean =>
  previousFeedbacks.some(
    ({ suggestionReason, daysAgo }) =>
      suggestionReason !== undefined && daysAgo <= (suggestionReason === reason ? 3 : 1),
  );
