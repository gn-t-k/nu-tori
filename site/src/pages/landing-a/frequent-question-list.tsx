import { breakAtPhrases } from "./break-at-phrases";
import { frequentQuestions } from "./frequent-questions";

export const FrequentQuestionList = () => (
  <dl class="lp-ruled-list lp-questions">
    {frequentQuestions.map(({ question, answer }) => (
      <div>
        <dt>{breakAtPhrases(question)}</dt>
        <dd>{breakAtPhrases(answer)}</dd>
      </div>
    ))}
  </dl>
);
