import type { MenuRow } from "../menu-row";

// kcal と、たんぱく質・脂質・炭水化物から計算した kcal を比べる。undefined は、公表の無い栄養があって比べられないこと
export const compareEnergy = ({
  kcal,
  protein,
  fat,
  carbohydrate,
}: MenuRow): { isMismatched: boolean; isMisread: boolean } | undefined => {
  if (protein === null || fat === null || carbohydrate === null) return undefined;
  const fromProteinAndFat = protein * kcalPerGram.protein + fat * kcalPerGram.fat;
  const computed = fromProteinAndFat + carbohydrate * kcalPerGram.carbohydrate;
  const isMismatched = Math.abs(computed - kcal) > Math.max(kcal * toleratedShare, toleratedKcal);
  // 酒の kcal の元はアルコールなので、たんぱく質と脂質がほとんど無く、計算した値が足りない
  const maximumInAlcohol = Math.min(kcal * maximumShareInAlcohol, maximumKcalInAlcohol);
  const isAlcoholic = fromProteinAndFat <= maximumInAlcohol && computed < kcal;
  return { isMismatched, isMisread: isMismatched && !isAlcoholic };
};

const kcalPerGram = { protein: 4, fat: 9, carbohydrate: 4 };
const toleratedShare = 0.15;
const toleratedKcal = 15;
const maximumShareInAlcohol = 0.1;
// 大ジョッキのビールは5kcalほど、茶わん1杯の飯は20kcalほど
const maximumKcalInAlcohol = 10;
