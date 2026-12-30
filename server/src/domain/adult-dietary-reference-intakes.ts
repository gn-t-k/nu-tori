import type { NutrientName } from "./food-composition/nutrient-name";

type AdultReferenceIntake = {
  kind: "推奨量" | "目安量" | "目標量";
  male: string;
  female: string;
};

// 厚生労働省「日本人の食事摂取基準（2025年版）」策定検討会報告書の、18歳以上の5つの年齢の区分の値の幅。
// https://www.mhlw.go.jp/stf/newpage_44138.html
// ナイアシンは、基準がトリプトファンの分を足した量で、成分表から入れた値と比べられないので載せない。コレステロールには1日の量の基準が無い
export const adultDietaryReferenceIntakes: Partial<Record<NutrientName, AdultReferenceIntake>> = {
  fiber_g: { kind: "目標量", male: "20〜22 g 以上", female: "17〜18 g 以上" },
  salt_equivalent_g: { kind: "目標量", male: "7.5 g 未満", female: "6.5 g 未満" },
  potassium_mg: { kind: "目標量", male: "3000 mg 以上", female: "2600 mg 以上" },
  calcium_mg: { kind: "推奨量", male: "750〜800 mg", female: "600〜650 mg" },
  magnesium_mg: { kind: "推奨量", male: "330〜380 mg", female: "270〜290 mg" },
  phosphorus_mg: { kind: "目安量", male: "1000 mg", female: "800 mg" },
  iron_mg: {
    kind: "推奨量",
    male: "6.5〜7.5 mg",
    female: "月経のある人 10.0〜10.5 mg、無い人 5.5〜6.0 mg",
  },
  zinc_mg: { kind: "推奨量", male: "9.0〜9.5 mg", female: "7.0〜8.0 mg" },
  copper_mg: { kind: "推奨量", male: "0.8〜0.9 mg", female: "0.7 mg" },
  manganese_mg: { kind: "目安量", male: "3.5 mg", female: "3.0 mg" },
  iodine_ug: { kind: "推奨量", male: "140 µg", female: "140 µg" },
  selenium_ug: { kind: "推奨量", male: "30〜35 µg", female: "25 µg" },
  chromium_ug: { kind: "目安量", male: "10 µg", female: "10 µg" },
  molybdenum_ug: { kind: "推奨量", male: "25〜30 µg", female: "25 µg" },
  vitamin_a_ug: { kind: "推奨量", male: "800〜900 µg", female: "650〜700 µg" },
  vitamin_d_ug: { kind: "目安量", male: "9.0 µg", female: "9.0 µg" },
  vitamin_e_mg: { kind: "目安量", male: "6.5〜7.5 mg", female: "5.0〜7.0 mg" },
  vitamin_k_ug: { kind: "目安量", male: "150 µg", female: "150 µg" },
  vitamin_b1_mg: { kind: "推奨量", male: "1.0〜1.2 mg", female: "0.7〜0.9 mg" },
  vitamin_b2_mg: { kind: "推奨量", male: "1.4〜1.7 mg", female: "1.1〜1.2 mg" },
  vitamin_b6_mg: { kind: "推奨量", male: "1.4〜1.5 mg", female: "1.2 mg" },
  vitamin_b12_ug: { kind: "目安量", male: "4.0 µg", female: "4.0 µg" },
  folate_ug: { kind: "推奨量", male: "240 µg", female: "240 µg" },
  pantothenic_acid_mg: { kind: "目安量", male: "6 mg", female: "5 mg" },
  biotin_ug: { kind: "目安量", male: "50 µg", female: "50 µg" },
  vitamin_c_mg: { kind: "推奨量", male: "100 mg", female: "100 mg" },
};
