// 店の名前・呼び名・品名の、字の書き方だけの違いをそろえる
export const normalizeName = (name: string): string =>
  name.normalize("NFKC").toLowerCase().replaceAll(/\s/gu, "");
