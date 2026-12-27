import { adaptation } from "./articles/adaptation";
import { calorieBalance } from "./articles/calorie-balance";
import { estimate } from "./articles/estimate";
import { expenditureRecord } from "./articles/expenditure-record";
import { pace } from "./articles/pace";
import { pfc } from "./articles/pfc";
import { weightTrend } from "./articles/weight-trend";
import type { LearnArticle } from "./learn-article";

// アプリで出会う順（目標を立てる → 目安と P・F・C → 体重 → 毎週の見直し）に置く（#1110）
export const learnArticles: readonly LearnArticle[] = [
  calorieBalance,
  pace,
  pfc,
  weightTrend,
  estimate,
  expenditureRecord,
  adaptation,
];
