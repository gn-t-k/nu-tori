import { breakAtPhrases } from "../../break-at-phrases";
import { frequentQuestions } from "./frequent-questions";

export const FrequentQuestionsList = () => (
  <div class="lp-questions">
    {frequentQuestions.map(({ question, answer }, index) => (
      <details open={index === 0}>
        <summary>{breakAtPhrases(question)}</summary>
        <p>{breakAtPhrases(answer)}</p>
      </details>
    ))}
  </div>
);
