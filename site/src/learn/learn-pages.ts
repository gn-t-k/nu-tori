import { createLearnPages } from "./create-learn-pages";
import { learnArticles } from "./learn-articles";

const learnArticleCountToList = 6;

export const learnPages = createLearnPages(learnArticles, {
  listed: learnArticles.length >= learnArticleCountToList,
});
