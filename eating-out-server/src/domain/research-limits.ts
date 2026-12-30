export const researchLimits = {
  searchesPerDay: 10,
  dollarsPerSearch: 0.15,
  // 値の無い店を初めて調べる分と、値のある店を調べ直す分
  dollarsPerMonth: { first: 3.1, again: 6.2 },
  // 動き出してから切れたとみるまでと、動き出さないものを捨てるまで。後ろは、6店が並んでも届かない長さ
  runningMinutes: 30,
  waitingMinutes: 180,
  pagesPerSearch: 400,
};
