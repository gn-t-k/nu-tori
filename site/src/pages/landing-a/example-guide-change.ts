import { dailyGuideExample } from "../daily-guide/daily-guide-example";

export const exampleGuideChange = (() => {
  const [first, second] = dailyGuideExample.reviews;
  if (first === undefined || second === undefined) {
    throw new Error("目安の例に、週の見直しが2回分無い");
  }
  const guidePfcG = { protein: 120, fat: 50, carbohydrate: 205 };
  const pfcKcal = guidePfcG.protein * 4 + guidePfcG.fat * 9 + guidePfcG.carbohydrate * 4;
  if (pfcKcal !== second.guideKcal) {
    throw new Error("LP の目安の PFC が、目安のカロリーと合わない");
  }
  return {
    previousGuideKcal: first.guideKcal,
    guideKcal: second.guideKcal,
    guidePfcG,
    previousExpenditureKcal: second.previousExpenditureKcal,
    expenditureKcal: second.expenditureKcal,
  };
})();
