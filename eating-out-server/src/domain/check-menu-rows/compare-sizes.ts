const scales = [
  /^(?:(ミニ)|(小)|(並|普通)|(中)|(大)|(特大?)|(超特大?))$/u,
  /^(?:(s)|(m)|(l)|(ll|xl))$/u,
];

// 並び順の分からない大きさなら NaN
export const compareSizes = (a: string | undefined, b: string | undefined): number => {
  const [left, right] = [a, b].map(
    (size) => size?.replace(/(?:盛り?|サイズ)?(?:\d+g)?$/u, "") ?? "",
  );
  return (
    scales
      .map((scale) => readRank(left, scale) - readRank(right, scale))
      .find((difference) => !Number.isNaN(difference)) ?? Number.NaN
  );
};

export const isKnownSize = (size: string): boolean => compareSizes(size, size) === 0;

const readRank = (size = "", scale: RegExp): number =>
  scale.exec(size)?.findIndex((found, index) => index > 0 && found !== undefined) ?? Number.NaN;
