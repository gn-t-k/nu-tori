import { AppStoreBadge } from "../app-store-badge";
import { appStoreListing } from "../app-store-listing";
import { createLandingVariantPage } from "../create-landing-variant-page";
import { formatYen } from "../format-yen";
import { landingPageHead } from "../landing-page-head";
import { subscriptionPrices } from "../subscription-prices";
import { AppGuideChange } from "./landing-a/app-guide-change";
import { AppKcalBar } from "./landing-a/app-kcal-bar";
import { AppMealCard } from "./landing-a/app-meal-card";
import { AppPersonalNotes } from "./landing-a/app-personal-notes";
import { appText } from "./landing-a/app-text";
import { AppWeightTrend } from "./landing-a/app-weight-trend";
import { AppWidget } from "./landing-a/app-widget";
import { breakAtPhrases } from "../break-at-phrases";
import { exampleDay, sumTotals } from "./landing-a/example-day";
import { FrequentQuestionsJsonLd } from "./landing-a/frequent-questions-json-ld";
import { FrequentQuestionsList } from "./landing-a/frequent-questions-list";
import { RiceAmountPicker } from "./landing-a/rice-amount-picker";
import { SendDemo } from "./landing-a/send-demo";
import { SoftwareApplicationJsonLd } from "./landing-a/software-application-json-ld";
import { dailyGuideExample } from "./daily-guide/daily-guide-example";
import { WeeksFigure } from "./daily-guide/weeks-figure";

export const landingAPage = createLandingVariantPage({
  variant: "a",
  listing: appStoreListing,
  ...landingPageHead,
  Content: ({ appStoreUrl }) => {
    const { guideKcal, ochazuke, curry, oyakodon, granolaBar } = exampleDay;
    const eatenByNoon = sumTotals([ochazuke, curry]);
    const leftAtNoonKcal = guideKcal - eatenByNoon.energyKcal;
    const exampleLossKg = Math.round(
      dailyGuideExample.initial.startingWeightTrendKg - dailyGuideExample.person.targetWeightKg,
    );
    return (
      <div class="lp">
        <section class="lp-hero">
          <div class="lp-wrap">
            <a class="lp-price-link" href="#price">
              料金
            </a>
            <div>
              <h1>
                痩せる
                <wbr />
                習慣は
                <br />
                食事の
                <wbr />
                記録から
              </h1>
              <p class="lp-lead">
                {breakAtPhrases(
                  "ダイエットは、|食べた|ものを|送るだけで|始められます。|写真を|撮る、|いつもの|料理を|選ぶ、|ひとこと|書く。|どれでも|記録に|なります。|正確に|近づけるのも、|目標を|立てるのも、|nu-tori\u00a0の|仕事です。",
                )}
              </p>
              <AppStoreBadge href={appStoreUrl} />
              <p class="lp-fine">
                {breakAtPhrases(
                  "30日間|無料。|自動で|課金されません。|iPhone\u00a0用の|アプリです。",
                )}
              </p>
            </div>
            <SendDemo />
          </div>
        </section>

        <section class="lp-handover lp-wrap">
          <h2>
            {breakAtPhrases("あなたの|仕事は")}
            <br />
            ここまでです
          </h2>
          <p class="lp-lead">
            {breakAtPhrases(
              "記録さえ|あれば、|そのあとの|面倒な|ことは| nu-tori\u00a0が|引き受けます。",
            )}
          </p>
        </section>

        <section class="lp-section">
          <div class="lp-wrap">
            <div class="lp-columns">
              <div>
                <h2>
                  ざっくり送っても
                  <br />
                  {breakAtPhrases("正確に|近づける")}
                </h2>
                <p class="lp-lead">
                  {breakAtPhrases(
                    "写真1枚でも|「カレー|食べた」の|ひとことでも、|nu-tori\u00a0は|材料と|量に|分けて|考えます。|栄養は|日本食品標準成分表の|値を|もとに|計算します。",
                  )}
                </p>
                <p class="lp-lead">
                  {breakAtPhrases(
                    "量が|分かりにくい|ご飯や|麺は、|記録したあとに|1つだけ|聞きます。|答えなくても|記録は|残ります。",
                  )}
                </p>
              </div>
              <RiceAmountPicker />
            </div>
            <div class="lp-fixes">
              <div>
                <div class="app app-screen app-timeline">
                  <p class="app-bubble">{breakAtPhrases("カレー|半分|残しちゃった")}</p>
                  <p>
                    {breakAtPhrases("昨日 19:30 の|カレーライスを|半分に|直しました。")}
                    <span class="app-secondary app-line">カレーライス　1皿 → 0.5皿</span>
                    <span class="app-undo">元に戻す</span>
                  </p>
                </div>
                <h3>{breakAtPhrases("違っていたら|言うだけ")}</h3>
                <p>{breakAtPhrases("会話で|伝えると、|記録の|ほうを|直します。")}</p>
              </div>
              <div>
                <div class="app app-screen">
                  <AppMealCard meal={granolaBar} />
                </div>
                <h3>{breakAtPhrases("パッケージの|裏を|撮るだけ")}</h3>
                <p>{breakAtPhrases("栄養成分表示が|写っていれば、|その値を|使います。")}</p>
              </div>
              <div>
                <div class="app app-screen">
                  <div class="app-card app-card-own">
                    親子丼
                    <span class="app-secondary app-line">ご飯 300 g（+156 kcal）</span>
                    <span class="app-line">覚えました：ご飯は 300 g</span>
                    <span class="app-undo">元に戻す</span>
                  </div>
                </div>
                <h3>{breakAtPhrases("いつもの|量を|覚える")}</h3>
                <p>{breakAtPhrases("同じ|答えが|続くと、|次からは|聞かずに|計算します。")}</p>
              </div>
              <div>
                <div class="app app-screen">
                  <div class="app-meal">
                    <p class="app-meal-sent">
                      {breakAtPhrases("〇〇バーガーで|テリヤキチキンバーガー|食べた")}
                    </p>
                    <div class="app-meal-body">
                      <b>{breakAtPhrases("テリヤキチキンバーガー|（〇〇バーガー）")}</b>
                      <b class="app-secondary">303 kcal</b>
                    </div>
                  </div>
                </div>
                <h3>{breakAtPhrases("外食は|公式の|値を|参照")}</h3>
                <p>{breakAtPhrases("店名と|品名で|公表値が|見つかれば、|その値を|使います。")}</p>
              </div>
            </div>
            <p class="lp-fine">
              {breakAtPhrases(
                "見積もりは|実際と|ずれる|ことがあります。|材料や|量は、|あとから|いつでも|直せます。|P\u00a0は|たんぱく質、|F\u00a0は|脂質、|C\u00a0は|炭水化物です。",
              )}
            </p>
          </div>
        </section>

        <section class="lp-section lp-tint">
          <div class="lp-wrap">
            <div class="lp-columns">
              <div class="app app-screen app-timeline">
                <div class="app-card">
                  <AppWeightTrend />
                </div>
                <AppGuideChange />
              </div>
              <div>
                <h2>
                  {breakAtPhrases("あなたの|体に")}
                  <br />
                  {breakAtPhrases("合わせた|目標を|立てる")}
                </h2>
                <p class="lp-lead">
                  {breakAtPhrases("食べた|量が|同じでも、|体重の|動き方は|人によって|違います。")}
                </p>
                <p class="lp-lead">
                  {breakAtPhrases(
                    "朝の|体重も|一緒に|記録すると、|nu-tori\u00a0は|食べた|量と|体重の|動きから、|あなたが|1日に|使う|カロリーを|見積もります。|「1日に|どれだけ|食べていいか」は、|週に|1度|計算し直します。",
                  )}
                </p>
                <p class="lp-lead">
                  {breakAtPhrases(
                    "減らしたい|人にも、|増やしたい|人にも、|今の|体重を|保ちたい|人にも|使えます。",
                  )}
                </p>
              </div>
            </div>
            <div class="lp-columns lp-weeks">
              <div>
                <h3>{breakAtPhrases("続けるほど|あなたに|合っていく")}</h3>
                <p>
                  {breakAtPhrases(
                    "最初の|見積もりが|ずれていても、|記録するほど|実際に|近づきます。|書き忘れの|ありそうな|日は、|計算から|外します。",
                  )}
                </p>
                <p>
                  <a href="/daily-guide">
                    {breakAtPhrases("食べていい量の|出し方を|くわしく|見る")}
                  </a>
                </p>
              </div>
              <WeeksFigure
                labels={{
                  description:
                    "推定した消費カロリーが毎週の体重で実際の消費カロリーに寄っていき、そこから目標に向けて減らす分を引いた食べる量の目安も下がる",
                  estimate: ["推定した", "消費カロリー"],
                  guide: ["食べる量", "の目安"],
                  truth: "実際の消費カロリー",
                  emphasized: "guide",
                  gap: ["目標に向けて", "減らす分"],
                }}
                caption={breakAtPhrases(
                  `${dailyGuideExample.person.goalWeeks}週間で|${exampleLossKg}\u00a0kg|減らす|目標を|立てた|人の、|最初の|5週間の|例です。`,
                )}
              />
            </div>
          </div>
        </section>

        <section class="lp-section">
          <div class="lp-wrap">
            <h2>{breakAtPhrases("目標に|届くまで|声をかける")}</h2>
            <div class="lp-moments">
              <div>
                <h3>食べる前に</h3>
                <div class="app app-screen app-timeline">
                  <p class="app-today-head">
                    <span>
                      あと <b>{appText.number(leftAtNoonKcal)}</b> →{" "}
                      <b>{appText.number(leftAtNoonKcal - oyakodon.totals.energyKcal)}</b> kcal
                    </span>
                  </p>
                  <AppKcalBar eaten={eatenByNoon} added={oyakodon.totals} guideKcal={guideKcal} />
                  <p class="app-bubble app-bubble-dish">親子丼 1杯</p>
                </div>
                <p>
                  {breakAtPhrases("いつもの|料理を|選ぶと、|食べたあとの|残りが|先に|見えます。")}
                </p>
              </div>
              <div>
                <h3>食べたあとに</h3>
                <div class="app app-screen app-timeline">
                  <div class="app-card app-card-own">
                    コッペパン
                    <b class="app-secondary app-line">349 kcal</b>
                  </div>
                  <p>
                    {breakAtPhrases(
                      "朝は|軽めだったので、|昼と|夜は|ふだんどおりの|量で|ちょうどよさそうです。",
                    )}
                  </p>
                </div>
                <p>
                  {breakAtPhrases("次の|食事の|考え方を|ひとこと。|いらなければ|止められます。")}
                </p>
              </div>
              <div>
                <h3>週のはじめに</h3>
                <div class="app app-screen">
                  <div class="app-card">
                    <b>週の振り返り</b>
                    <span class="app-line">間に合うペースです</span>
                    <span class="app-secondary app-line">
                      {breakAtPhrases("期限に|間に合う|ペース")}{" "}
                      <span class="lp-nowrap">−0.4 kg／週</span>
                    </span>
                  </div>
                </div>
                <p>
                  {breakAtPhrases("体重の|減り方が|期限に|間に合うかを、|1週間ごとに|確かめます。")}
                </p>
              </div>
              <div>
                <h3>聞きたいときに</h3>
                <div class="app app-screen app-timeline">
                  <p class="app-bubble">
                    {breakAtPhrases("ここまでの|食事の|フィードバックを|ください。")}
                  </p>
                  <ul>
                    <li>{breakAtPhrases("朝の|おにぎりは|炭水化物が|中心です")}</li>
                    <li>{breakAtPhrases("昼の|親子丼で|たんぱく質が|とれています")}</li>
                    <li>{breakAtPhrases("明日の|朝は|卵を|足すと|よさそうです")}</li>
                  </ul>
                </div>
                <p>{breakAtPhrases("その日の|記録を|見て|答えます。")}</p>
              </div>
            </div>
            <div class="lp-columns lp-weeks">
              <div>
                <h3>{breakAtPhrases("お店で|聞ける|今日の|おすすめ")}</h3>
                <p>
                  {breakAtPhrases(
                    "外食の|日も、|注文する|前に|聞いて|みてください。|お店が|公表している|値を|調べて、|残りの|カロリーと|栄養に|合う品を|答えます。",
                  )}
                </p>
                <p class="lp-fine">
                  {breakAtPhrases("公表している|値が|見つからない|お店も|あります。")}
                </p>
              </div>
              <div class="app app-screen app-timeline">
                <p class="app-bubble">
                  {breakAtPhrases("〇〇バーガーに|来たんだけど、|何が|おすすめ？")}
                </p>
                <p>{breakAtPhrases("朝ごはんなら、|次の|2つが|合いそうです。")}</p>
                <ul>
                  <li>
                    <b>テリヤキチキンバーガー</b>
                    {breakAtPhrases(
                      "（1個、|303\u00a0kcal）：|たんぱく質が|20.1\u00a0g|とれて、|脂質も|10.3\u00a0gと|軽めです。",
                    )}
                  </li>
                  <li>
                    <b>ロースカツバーガー</b>
                    {breakAtPhrases(
                      "（1個、|410\u00a0kcal）：|しっかり|食べたい|朝向きです。|脂質は|16.3\u00a0gで|収まります。",
                    )}
                  </li>
                </ul>
              </div>
            </div>
          </div>
        </section>

        <section class="lp-section lp-tint">
          <div class="lp-wrap lp-columns">
            <div>
              <h2>
                {breakAtPhrases("あなたの|食べ方を")}
                <br />
                覚える
              </h2>
              <p class="lp-lead">
                {breakAtPhrases(
                  "好みや|事情を|会話で|話すと、|nu-tori\u00a0が|覚えて、|次からの|提案に|生かします。|いつもの|作り方や|量は、|食事を|見積もる|ときの|手がかりにも|なります。",
                )}
              </p>
              <p class="lp-lead">
                {breakAtPhrases(
                  "病名や|薬などは、|覚える前に|確認します。|覚えた|ことは|一覧で|見られて、|いつでも|直したり|消したり|できます。|覚えるのを|止める|ことも|できます。",
                )}
              </p>
            </div>
            <AppPersonalNotes />
          </div>
        </section>

        <section class="lp-section lp-purple">
          <div class="lp-wrap">
            <h2>
              {breakAtPhrases("習慣化の|ために")}
              <br />
              {breakAtPhrases("手間を|極限まで|省きました")}
            </h2>
            <p class="lp-lead">
              {breakAtPhrases(
                "細かい|検索も、|グラムの|入力も|いりません。|そのとき|楽な|やり方で|送ってください。",
              )}
            </p>
            <div class="lp-ways">
              <div class="lp-ways-wide">
                <h3>撮るだけ</h3>
                <div class="lp-photos">
                  <figure>
                    <img src={curry.photo.src} alt={curry.photo.alt} width="800" height="600" />
                    <figcaption>料理の写真</figcaption>
                  </figure>
                  <figure>
                    <img
                      src={granolaBar.photo?.src}
                      alt={granolaBar.photo?.alt}
                      width="800"
                      height="600"
                    />
                    <figcaption>成分表の写真</figcaption>
                  </figure>
                </div>
                <p>{breakAtPhrases("料理名も|数字も|打たなくて|大丈夫です。")}</p>
              </div>
              <div>
                <h3>選ぶだけ</h3>
                <ul class="lp-dishes">
                  <li>
                    おにぎり <small>2個</small>
                  </li>
                  <li class="lp-dish-picked">
                    親子丼 <small>1杯</small>
                  </li>
                  <li>
                    カレーライス <small>1皿</small>
                  </li>
                  <li>
                    ぎょうざ <small>6個</small>
                  </li>
                </ul>
                <p>
                  {breakAtPhrases(
                    "いつもの|料理が|候補に|並びます。|前と|同じ|食事も、|もう一度|記録できます。",
                  )}
                </p>
              </div>
              <div>
                <h3>書くだけ</h3>
                <ul class="lp-messages">
                  <li>カレー食べた</li>
                  <li>{breakAtPhrases("夜は|餃子6個と|ビール2杯")}</li>
                  <li>唐揚げちょっと</li>
                </ul>
                <p>
                  {breakAtPhrases("撮り忘れても|大丈夫です。|友だちに|話すように|書いてください。")}
                </p>
              </div>
              <div class="lp-ways-wide lp-columns">
                <div>
                  <h3>ウィジェット対応</h3>
                  <p>
                    {breakAtPhrases(
                      "今日|あと|どれだけ|食べていいかが、|ホーム画面と|ロック画面で|見えます。|写真を|撮るのも|体重の|記録も、|アプリを|探さずに|始められます。",
                    )}
                  </p>
                </div>
                <AppWidget />
              </div>
            </div>
          </div>
        </section>

        <section class="lp-section" id="price">
          <div class="lp-wrap">
            <h2>
              痩せるかどうかを
              <br />
              {breakAtPhrases("30日間|無料で|確かめてください")}
            </h2>
            <p class="lp-lead">
              {breakAtPhrases(
                "体重は|毎日|上がり下がりするので、|1週間では|変化が|見えにくい|ものです。|だから|無料の|期間は|30日に|しました。|体重の|傾向を|見てから、|続けるかどうかを|決めてください。",
              )}
            </p>
            <p class="lp-lead">
              <b>
                {breakAtPhrases(
                  "支払い方法の|登録は|いりません。|30日が|過ぎても、|自動で|課金される|ことは|ありません。",
                )}
              </b>
            </p>
            <p class="lp-fine">{breakAtPhrases("体重の|変わり方には|個人差が|あります。")}</p>
            <div class="lp-prices">
              <div>
                <h3>続けるなら</h3>
                <p class="lp-price">
                  {breakAtPhrases(
                    `月\u00a0${formatYen(subscriptionPrices.monthlyYen)}\u00a0か| 年\u00a0${formatYen(subscriptionPrices.yearlyYen)}`,
                  )}
                </p>
                <p>
                  {breakAtPhrases(
                    "税込の|価格です。|自分で|購入した|ときから|始まる|サブスクリプションで、|解約するまで|自動で|更新されます。|いつでも|解約できます。",
                  )}
                </p>
              </div>
              <div>
                <h3>続けないなら</h3>
                <p class="lp-price">{breakAtPhrases("何も|しなくて|大丈夫")}</p>
                <p>
                  {breakAtPhrases(
                    "料金は|かかりません。|体重の|記録と、|それまでの|記録の|見返しは|続けて|使えます。",
                  )}
                </p>
              </div>
            </div>
          </div>
        </section>

        <section class="lp-section lp-tint">
          <div class="lp-wrap">
            <h2>気になること</h2>
            <FrequentQuestionsList />
          </div>
        </section>

        <section class="lp-closing">
          <div class="lp-wrap">
            <h2>
              今日
              <br />
              {breakAtPhrases("なに|食べた？")}
            </h2>
            <p class="lp-lead">{breakAtPhrases("その|答えが、|良い|習慣の|1日目に|なります。")}</p>
            <a class="lp-start" href={appStoreUrl}>
              30日間無料で確かめる
            </a>
            <p class="lp-fine">自動で課金されません。</p>
            <p class="lp-fine lp-example-note">画面の値と会話は見本です。</p>
          </div>
        </section>
        <SoftwareApplicationJsonLd />
        <FrequentQuestionsJsonLd />
        <script src="/landing-a.js" defer />
      </div>
    );
  },
});
