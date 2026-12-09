import { createLearnPages } from "./create-learn-pages";
import { learnArticles } from "./learn-articles";

// 最初に出す本数（#1110 の6本）。並びがそろうまで考え方のページを隠す
const learnArticleCountToList = 6;

export const learnPages = createLearnPages(learnArticles, {
  listed: learnArticles.length >= learnArticleCountToList,
});
