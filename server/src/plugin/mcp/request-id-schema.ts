import { z } from "zod";

export const requestIdSchema = z
  .string()
  .min(1)
  .max(200)
  .describe(
    "この記録を見分ける値。記録ごとに新しい値（UUID など）を作る。失敗や時間切れでやり直すときだけ、同じ値を使う（二重に記録されない）",
  );
