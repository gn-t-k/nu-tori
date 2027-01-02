import adultDietaryReferenceIntakesJson from "../../../shared/adult-dietary-reference-intakes.json";
import type { NutrientName } from "./food-composition/nutrient-name";

type AdultReferenceIntake = { kind: string; male: string; female: string };

// 厚生労働省「日本人の食事摂取基準（2025年版）」策定検討会報告書の、18歳以上の5つの年齢の区分の値の幅。
// https://www.mhlw.go.jp/stf/newpage_44138.html
// ナイアシンは、基準がトリプトファンの分を足した量で、成分表から入れた値と比べられないので載せない。コレステロールには1日の量の基準が無い
export const adultDietaryReferenceIntakes: Partial<Record<NutrientName, AdultReferenceIntake>> =
  adultDietaryReferenceIntakesJson;
