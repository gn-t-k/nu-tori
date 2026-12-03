// 「|」で区切った文を、区切りごとに <wbr /> を挟んで返す。LP は site.css の .lp の keep-all で、<wbr /> と句読点と空白のあとでしか折り返さないので、文は語の境目ごとに「|」で区切って渡す
export const phrases = (text: string) =>
  text.split("|").flatMap((phrase, index) => (index === 0 ? [phrase] : [<wbr />, phrase]));
