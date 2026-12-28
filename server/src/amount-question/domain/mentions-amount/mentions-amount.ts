export const mentionsAmount = (text: string): boolean => amount.test(text.normalize("NFKC"));

const amount =
  /[0-9一二三四五六七八九十半](\.[0-9]+)?\s*(g|グラム|kg|キロ|枚|玉|合|杯|膳|束|人前|切り)|大盛|中盛|小盛|並盛|特盛|普通盛|山盛|少なめ|少な目|多め|多目|軽め|軽く|控えめ|半分|半ライス|替え玉|おかわり/i;
