export const replyGuideTopics = ["cut_or_bulk", "bulk_pace", "protein_for_training"] as const;

export type ReplyGuideTopic = (typeof replyGuideTopics)[number];

export const replyGuides: Readonly<
  Record<ReplyGuideTopic, { whenToRead: string; lines: readonly string[] }>
> = {
  cut_or_bulk: {
    whenToRead: "筋トレをする人が、減量と増量のどちらをするか",
    lines: [
      "筋トレを始めたばかりのころは、体重を動かさなくても体が変わりやすい。体重を保つ目標のまま、筋トレを続けることを先にする（いまの目標が減量なら、そのまま続けてもよい）。",
      "持てる重さの伸びが落ち着いてきたら、脂肪が気になるなら減量、気にならず筋肉を増やしたいなら増量。どちらとも言えなければ、やりたいほうでよい。",
      "体脂肪率は正確に測りにくいので、決め手にしない。",
      "目標の向きは、目標の画面から変えられる。",
    ],
  },
  bulk_pace: {
    whenToRead: "増量で、体重を増やす速さ",
    lines: [
      // https://pmc.ncbi.nlm.nih.gov/articles/PMC10620361/
      "増量の速さは、週に体重の 0.25〜0.5%（出どころ: 2023年の増量の研究）。筋トレの経験が長いほど、遅いほうにする。速くしても、増えるのは主に脂肪。",
      "いまの速さは、週ごとの体重の傾向から出して比べる。",
      "食べる量は、増やすことも減らすことも勧めず、いまのまま（1日の目安がある人は、目安のまま）にする。目安は週ごとに見直される。速さを変えたいなら、目標の画面で期限を決め直す。",
    ],
  },
  protein_for_training: {
    whenToRead: "筋トレをする人の、たんぱく質の量",
    lines: [
      // https://jissn.biomedcentral.com/articles/10.1186/s12970-017-0177-8 と https://pubmed.ncbi.nlm.nih.gov/24092765/
      "筋トレをする人のたんぱく質は、1日に体重 1 kg あたり 1.4〜2.0 g（出どころ: 国際スポーツ栄養学会の2017年の見解）。",
      "1日の目安がある人には、まずその量に毎日届くことを勧める。減量中は、そこから幅の多いほうへ増やすと、筋肉を保ちやすい。",
      "増やす分は脂質か炭水化物と入れ替え、カロリーは増やさない。",
    ],
  },
};
