export const researchLimits = {
  searchesPerDay: 10,
  dollarsPerSearch: 0.15,
  // 値の無い店を初めて調べる分と、値のある店を調べ直す分
  dollarsPerMonth: { first: 3.1, again: 6.2 },
  runningMinutes: 30,
  pagesPerSearch: 400,
};
