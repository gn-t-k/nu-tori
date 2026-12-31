import { z } from "zod";
import acceptedRanges from "../../../../shared/accepted-ranges.json";
import type { BodyData } from "../../expenditure-estimate/domain/body-data";

const { heightCentimeters, ageYears } = acceptedRanges;

// 範囲は、直し方を返せるようドメイン層で確かめる
export const bodyDataSchema = z
  .object({
    sex: z.enum(["male", "female"]),
    heightCentimeters: z
      .number()
      .describe(`身長（cm）。${heightCentimeters.minimum}〜${heightCentimeters.maximum}`),
    ageYears: z.int().describe(`歳。${ageYears.minimum}〜${ageYears.maximum}`),
    activityLevel: z
      .enum(["sedentary", "standing", "active"])
      .describe(
        "ふだんの動き。sedentary はほぼ座り仕事、standing は立ち仕事が多い、active はよく動く",
      ),
  })
  .nullish()
  .describe(
    "消費カロリーの計算に使う体の情報。propose_goals に求められたときだけ、使う人に尋ねて付ける。推測で埋めない。保存しない",
  );

export const toBodyData = (bodyData: z.infer<typeof bodyDataSchema>): BodyData | undefined => {
  if (bodyData === undefined || bodyData === null) {
    return undefined;
  }
  const { activityLevel, ...measured } = bodyData;
  return { ...measured, activity: { type: "level", level: activityLevel } };
};

export const bodyDataRangeRules = `heightCentimeters は ${heightCentimeters.minimum}〜${heightCentimeters.maximum}、ageYears は ${ageYears.minimum}〜${ageYears.maximum} にする。`;
