export const normalizeName = (name: string): string =>
  name
    .normalize("NFKC")
    .replaceAll(/[⺟-⻲]/gu, (radical) => kanjiByRadical.get(radical) ?? radical)
    .toLowerCase()
    .replaceAll(/\s/gu, "");

// PDF から取り出した文字には、漢字の代わりに、同じ形の部首の文字が入ることがある。NFKC は、この範囲の部首をそろえない
const kanjiByRadical = new Map([
  ["⺟", "母"],
  ["⻁", "虎"],
  ["⻄", "西"],
  ["⻅", "見"],
  ["⻆", "角"],
  ["⻉", "貝"],
  ["⻋", "車"],
  ["⻑", "長"],
  ["⻔", "門"],
  ["⻘", "青"],
  ["⻛", "風"],
  ["⻜", "飛"],
  ["⻝", "食"],
  ["⻢", "馬"],
  ["⻣", "骨"],
  ["⻤", "鬼"],
  ["⻥", "魚"],
  ["⻦", "鳥"],
  ["⻨", "麦"],
  ["⻩", "黄"],
  ["⻫", "斉"],
  ["⻭", "歯"],
  ["⻯", "竜"],
  ["⻲", "亀"],
]);
