import { type ReplyGuideTopic, replyGuides } from "./reply-guides";

export const readReplyGuide = (topic: ReplyGuideTopic): string =>
  [...replyGuides[topic].lines, "", howToAnswer].join("\n");

const howToAnswer =
  "答え方: 勧めを1つに決めて、はじめに書く。幅の数字は「一般的な目安」として、出どころを短く添えて挙げ、この人の体重で計算した量を、いまの記録と比べる。尋ねられていないことは足さない。手引きを読んだことには触れない";
