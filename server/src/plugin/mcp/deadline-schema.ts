import { z } from "zod";
import { acceptedDeadlineDays } from "../../goal/domain/accepted-deadline";

const { minimum, maximum } = acceptedDeadlineDays;

export const deadlineRules = `deadlineOn は 2027-03-31 の形の日付で、目標を始める日（ふつうは今日）を1日目と数えて ${minimum}〜${maximum} 日目にする。`;

export const deadlineSchema = z
  .string()
  .nullish()
  .describe(`目標の期限。減らす・増やすときは必ず付け、保つときは省く。${deadlineRules}`);
