import { removePhraseMarks } from "./break-at-phrases";
import { frequentQuestions } from "./frequent-questions";
import { JsonScript } from "./json-script";

// 見えている問いと答えと同じ文を、FAQPage の構造化データにする
export const FrequentQuestionsJsonLd = () => (
  <JsonScript
    type="application/ld+json"
    value={{
      "@context": "https://schema.org",
      "@type": "FAQPage",
      mainEntity: frequentQuestions.map(({ question, answer }) => ({
        "@type": "Question",
        name: removePhraseMarks(question),
        acceptedAnswer: { "@type": "Answer", text: removePhraseMarks(answer) },
      })),
    }}
  />
);
