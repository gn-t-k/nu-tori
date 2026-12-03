// LP は site.css の .lp の keep-all で、<wbr /> と句読点と空白のあとでしか折り返さないので、文は語の境目ごとに「|」で区切って渡す
export const breakAtPhrases = (text: string) =>
  text.split("|").flatMap((phrase, index) => (index === 0 ? [phrase] : [<wbr />, phrase]));

// アプリの画面の見本のように、折り返す所を入れずに同じ文を出すときに使う
export const removePhraseMarks = (text: string) => text.replaceAll("|", "");
