import type { LearnArticle } from "../learn-article";

// 「nu-tori では」の決まりの文は、書いたときのサーバーのドメイン層のコードに合わせた（server/src/daily-guide/domain/compute-macronutrient-guides/compute-macronutrient-guides.ts）。サーバーで値や決まりを変えたら、同じ PR でここを直す
export const pfc: LearnArticle = {
  slug: "pfc",
  question: "PFCバランスとは？タンパク質は1日何グラム？",
  description:
    "PFC は、食べ物のカロリーをたんぱく質・脂質・炭水化物に分けた内訳です。体重の減り方は PFC の割合より食べる量で決まることと、たんぱく質を目標体重 1 kg あたり 1.6 g とる理由を、研究をもとに説明します。",
  Lead: () => (
    <>
      <p>
        ダイエットを調べると、「糖質を抜く」「脂質を控える」「タンパク質をとる」など、何を食べるかの話がたくさん出てきます。どれから気にすればいいのか、迷ってしまいます。
      </p>
      <p>
        研究では、炭水化物や脂質の割合を変えた食事どうしを比べても、体重の減り方はほとんど変わりませんでした。体重を決めるのは、まず食べる量（カロリー）です。そのうえで、たんぱく質を多めにとると、体重を減らしながら筋肉を残しやすくなります。
      </p>
      <p>
        nu-tori では、1日の摂取カロリーの目安とあわせて P・F・C
        の目安も表示します。まずは摂取カロリーを目安に合わせ、次にたんぱく質の目安（目標体重 1 kg
        あたり 1.6 g）に近づけるのがおすすめです。
      </p>
    </>
  ),
  claims: [
    {
      heading: "PFCは食べ物のカロリーの内訳",
      Research: () => (
        <>
          <p>
            食べ物のカロリーのもとは、主に3つの栄養素です。P はたんぱく質（Protein）、F
            は脂質（Fat）、C は炭水化物（Carbohydrate）です。1 g
            あたりのカロリーは、たんぱく質と炭水化物が約 4 kcal、脂質が約 9 kcal
            です。同じ重さなら、脂質はほかの2つの倍以上のカロリーになります。
          </p>
          <p>
            1日のカロリーのうち P・F・C がそれぞれどのくらいを占めるかを、PFC
            バランスと呼びます。厚生労働省の「日本人の食事摂取基準」では、成人の目標量として、たんぱく質
            13〜20%、脂質 20〜30%、炭水化物 50〜65% が目安とされています。
          </p>
        </>
      ),
      NuTori: () => (
        <>
          <p>
            nu-tori は、1日の摂取カロリーの目安とあわせて、P・F・C それぞれの目安を計算します。P
            は目標体重から計算し（下で説明します）、F は1日の目安の 25%、C は残りのカロリー分です。1
            g あたり P と C は 4 kcal、F は 9 kcal で換算し、どれも 5 g 単位に丸めます。
          </p>
          <p>
            F の 25% は食事摂取基準の範囲内です。減量中は摂取カロリー全体を抑えながら P
            を目標体重ベースで確保するため、割合で見ると P は基準の範囲より高めに、C
            は低めになることがあります。
          </p>
        </>
      ),
    },
    {
      heading: "体重の減り方は食べる物の種類より量で決まる",
      Research: () => (
        <>
          <p>
            体重を減らしたい811人を、脂質・たんぱく質・炭水化物の割合が違う4つの食事グループに分け、どの食事も消費カロリーより少なくなるようにして2年間続けた研究があります。2年後の体重の減り方は、4つの食事でほとんど同じでした。
          </p>
          <p>
            別の研究では、609人を脂質を控える食事と炭水化物を控える食事のグループに分けて1年間比べました。減った体重の平均は、脂質を控えたグループで約
            5.3 kg、炭水化物を控えたグループで約 6.0 kg で、明確な差は見られませんでした。
          </p>
          <p>
            どちらの研究でも、体重がどれだけ減るかを左右したのは、何を控えたかより、摂取カロリーをどれだけ減らせたかでした。
          </p>
        </>
      ),
      NuTori: () => (
        <>
          <p>
            nu-tori
            の1日のまとめ表示では、その日に食べたカロリーと残りの目安を円（リング）で表示し、P・F・C
            はその下に目安と比べるバーで表示します。P・F・C
            が目安ぴったりでなくても、摂取カロリーが1日の目安に近ければ体重は減っていきます。
          </p>
        </>
      ),
    },
    {
      heading: "たんぱく質を多めにとると筋肉を残しやすい",
      Research: () => (
        <>
          <p>
            食べる量を減らしているときにたんぱく質を多めにとると、筋肉が落ちにくくなります。若い男性40人に、消費カロリーより約
            40% 少ない食事と激しいトレーニングを4週間続けてもらった研究では、たんぱく質を1日に体重 1
            kg あたり 2.4 g とったグループは、1.2 g
            のグループより脂肪が多く減り、筋肉などの除脂肪体重も増えました。
          </p>
          <p>
            一方で、多くとるほどよいわけでもありません。筋力トレーニングをしている人を対象とした49件の研究をまとめた分析では、1日に体重
            1 kg あたり約 1.6 g より多くとっても、筋肉の増え方はほとんど変わりませんでした。
          </p>
        </>
      ),
      NuTori: () => (
        <>
          <p>
            nu-tori の P の目安は、目標体重 1 kg あたり 1.6 g です。目標体重が 60 kg なら約 95
            g（1.6 g × 60 を 5 g
            単位に丸めた値）です。今の体重ではなく目標体重から出すので、体重が減っても目安は変わりません。
          </p>
          <p>
            1日の摂取カロリーの目安が少ないと、P だけで目安の多くを占めてしまいます。そのため
            nu-tori は、P の分のカロリーが1日の目安の 35% を超えないようにします。
          </p>
        </>
      ),
    },
  ],
  sources: [
    {
      claim: "グラムからカロリーへの換算（4・9・4 kcal/g）",
      citation:
        "FAO. Food energy – methods of analysis and conversion factors. FAO Food and Nutrition Paper 77. 2003.",
      url: "https://www.fao.org/4/y5022e/y5022e04.htm",
      linkLabel: "FAO の第3章",
    },
    {
      claim: "脂質と炭水化物の割合",
      citation:
        "厚生労働省「日本人の食事摂取基準（2025年版）」の目標量（成人で、脂質は 20〜30%、炭水化物は 50〜65%、たんぱく質は 13〜20%（50〜64 歳は 14〜20%、65 歳以上は 15〜20%））。",
      url: "https://www.mhlw.go.jp/stf/newpage_44138.html",
      linkLabel: "厚生労働省のページ",
    },
    {
      claim: "脂質・たんぱく質・炭水化物の割合が違っても、体重の減り方がほとんど変わらないこと",
      citation:
        "Sacks FM, Bray GA, Carey VJ, et al. Comparison of weight-loss diets with different compositions of fat, protein, and carbohydrates. N Engl J Med. 2009;360(9):859-873.",
      url: "https://doi.org/10.1056/NEJMoa0804748",
      linkLabel: "doi:10.1056/NEJMoa0804748",
    },
    {
      claim: "脂質を控える食事と炭水化物を控える食事で、1年の体重の減り方に差がはっきりしないこと",
      citation:
        "Gardner CD, Trepanowski JF, Del Gobbo LC, et al. Effect of low-fat vs low-carbohydrate diet on 12-month weight loss in overweight adults and the association with genotype pattern or insulin secretion: the DIETFITS randomized clinical trial. JAMA. 2018;319(7):667-679.",
      url: "https://doi.org/10.1001/jama.2018.0245",
      linkLabel: "doi:10.1001/jama.2018.0245",
    },
    {
      claim: "食べる量を減らしているときに、たんぱく質を多めにとると筋肉が落ちにくいこと",
      citation:
        "Longland TM, Oikawa SY, Mitchell CJ, Devries MC, Phillips SM. Higher compared with lower dietary protein during an energy deficit combined with intense exercise promotes greater lean mass gain and fat mass loss: a randomized trial. Am J Clin Nutr. 2016;103(3):738-746.",
      url: "https://doi.org/10.3945/ajcn.115.119339",
      linkLabel: "doi:10.3945/ajcn.115.119339",
    },
    {
      claim: "たんぱく質（目標体重 1 kg あたり 1.6 g）",
      citation:
        "Morton RW, et al. A systematic review, meta-analysis and meta-regression of the effect of protein supplementation on resistance training-induced gains in muscle mass and strength in healthy adults. Br J Sports Med. 2018;52(6):376-384（筋力トレーニングをする人で、1日に体重 1 kg あたり 1.62 g より多くとっても、除脂肪量の増え方は変わらなかった）。",
      url: "https://doi.org/10.1136/bjsports-2017-097608",
      linkLabel: "doi:10.1136/bjsports-2017-097608",
    },
  ],
  decidedByNuTori: [],
};
