import { calorieBalance } from "./articles/calorie-balance";
import type { LearnArticle } from "./learn-article";

// アプリで出会う順（目標を立てる → 目安と P・F・C → 体重 → 毎週の見直し）に置く（#1110）
export const learnArticles: readonly LearnArticle[] = [calorieBalance];
