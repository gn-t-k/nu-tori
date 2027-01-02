import { type ReplyGuideTopic, replyGuides } from "./reply-guides";

export const readReplyGuide = (topic: ReplyGuideTopic): string =>
  [...replyGuides[topic].lines, "", howToAnswer].join("\n");

const howToAnswer =
  "答え方: 勧めを1つに決めて、はじめに書く。この人の記録を1つ添える。尋ねられていないことは足さない。手引きを読んだことには触れない";
