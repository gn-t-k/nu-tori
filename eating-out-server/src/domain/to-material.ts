// ページの文が、資料の囲みを閉じたように見せるのを防ぐ
export const toMaterial = (text: string): string =>
  text.replaceAll("<", "＜").replaceAll("\n", " ");
