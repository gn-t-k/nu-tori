import example from "./daily-guide-example.json";

export const dailyGuideExample = (() => {
  const [firstReview, secondReview, thirdReview, fourthReview] = example.reviews;
  const firstDay = example.days[0];
  const lastDay = example.days.at(-1);
  const plateauStart = example.plateau[0];
  if (plateauStart === undefined) {
    throw new Error("出し方のページの例に、横ばいの週の始まりが無い");
  }
  const plateauAfterOneYear = example.plateau.find(({ week }) => week - plateauStart.week === 52);
  const plateauAfterTwoYears = example.plateau.at(-1);
  if (
    firstReview === undefined ||
    secondReview === undefined ||
    thirdReview === undefined ||
    fourthReview === undefined ||
    firstDay === undefined ||
    lastDay === undefined ||
    plateauAfterOneYear === undefined ||
    plateauAfterTwoYears === undefined
  ) {
    throw new Error("出し方のページの例に、本文が使う日か週が無い");
  }

  const assumptions = [
    ["見直しが4週ある", example.reviews.length === 4],
    [
      "食事を毎週7日とも記録した",
      example.reviews.every(({ recordedMealDayCount }) => recordedMealDayCount === 7),
    ],
    [
      "1週目は体重の傾向が増え、推定が高すぎる向きのずれ",
      firstReview.actualWeightChangeKg > 0 && firstReview.deviationKg < 0,
    ],
    [
      "1週目と2週目だけ、1週の変化の幅で止まる",
      firstReview.limitHits.includes("weekly_change") &&
        secondReview.limitHits.includes("weekly_change") &&
        thirdReview.limitHits.length === 0 &&
        fourthReview.limitHits.length === 0,
    ],
    [
      "1週目だけ、推定消費カロリーの動きが1回の上限で止まる",
      firstReview.hitAdjustmentLimit &&
        !secondReview.hitAdjustmentLimit &&
        !thirdReview.hitAdjustmentLimit &&
        !fourthReview.hitAdjustmentLimit,
    ],
    [
      "直す割合が週ごとに小さくなる",
      example.reviews.every(
        ({ gain }, index) => index === 0 || gain < (example.reviews[index - 1]?.gain ?? 0),
      ),
    ],
    ["4週目のあと、2年分を4週ごとに並べる", plateauAfterTwoYears.week - plateauStart.week === 104],
  ] as const;
  const broken = assumptions.filter(([, holds]) => !holds).map(([assumption]) => assumption);
  if (broken.length > 0) {
    throw new Error(`出し方のページの例が、本文の筋と合わなくなった: ${broken.join("、")}`);
  }

  return {
    ...example,
    exampleReview: firstReview,
    lastReview: fourthReview,
    firstDay,
    lastDay,
    plateauStart,
    plateauAfterOneYear,
    plateauAfterTwoYears,
  };
})();
