export const mentionsAmount = (text: string): boolean => {
  const normalized = text.normalize("NFKC");
  return [countWithUnit, heap, bareGrams].some((pattern) => pattern.test(normalized));
};

const countWithUnit =
  /[0-9〇一二三四五六七八九十百半](\.[0-9]+)?\s*(g|グラム|kg|キロ|枚|玉|合|杯|膳|束|人前|切り|パック)/i;

const heap =
  /(大|中|小|並|特|普通|山|おお)(盛|もり)|少なめ|少な目|多め|多目|軽め|軽く|控えめ|半分|半量|半ライス|替え玉|おかわり/;

const bareGrams =
  /(ご飯|ごはん|ライス|麺|うどん|そば|そうめん|パスタ|パン)[はを]?\s*[0-9]{2,4}(?![0-9:時分月日年円])/;
