import { AppStoreBadge } from "../app-store-badge";
import { appStoreListing } from "../app-store-listing";
import { createLandingVariantPage } from "../create-landing-variant-page";
import { formatYen } from "../format-yen";
import { landingPageHead } from "../landing-page-head";
import { subscriptionPrices } from "../subscription-prices";
import { AppTextMeal } from "./landing-a/app-text-meal";
import { AppMealCard } from "./landing-a/app-meal-card";
import { examplePhotoMeals } from "./landing-a/example-photo-meals";
import { exampleTextMeals } from "./landing-a/example-text-meals";
import { AppComposer } from "./landing-a/app-composer";
import { FrequentQuestionsList } from "./landing-a/frequent-questions-list";
import { FrequentQuestionsJsonLd } from "./landing-a/frequent-questions-json-ld";
import { LunchDay } from "./landing-a/lunch-day";
import { MealPhotoPicker } from "./landing-a/meal-photo-picker";
import { breakAtPhrases, removePhraseMarks } from "./landing-a/break-at-phrases";
import { SoftwareApplicationJsonLd } from "./landing-a/software-application-json-ld";
import stepShots from "./landing-a/step-shots.json";
import { dailyGuideExample } from "../daily-guide-example/daily-guide-example";
import { WeeksFigure } from "../daily-guide-example/weeks-figure";

// LP の版 a。並びと見た目は #594 の解決コメントの1〜11（https://github.com/gn-t-k/nu-tori/issues/594#issuecomment-6306406922）と、その試作の版8。
// 文は PR #809 で開発者と節ごとに決めた本番の文言で、掲載情報をこの文に合わせるのは #816。
// 手順の絵は、合成のコマンド（site/AGENTS.md の「合成する」）が本物の生の画面から書き出した画像を、書き出した幅と高さで置く（#857）。iPhone の絵は自分で描かない。
// LP_VARIANTS（wrangler.jsonc）に "a" を入れるまで、外からは見えない
export const landingAPage = createLandingVariantPage({
  variant: "a",
  listing: appStoreListing,
  ...landingPageHead,
  Content: ({ appStoreUrl }) => {
    const curry = examplePhotoMeals.find(({ key }) => key === "curry");
    if (curry === undefined) {
      throw new Error("撮るだけの節と昼ごはんの日の見本のカレーライスが、見本の食事に無い");
    }
    const ochazuke = exampleTextMeals.find(({ key }) => key === "ochazuke");
    if (ochazuke === undefined) {
      throw new Error("撮るだけの節の見本のお茶漬けが、書いた食事の見本に無い");
    }
    // 目安の節の図は出し方のページの見本の人なので、説明の数も同じ書き出しから取る
    const exampleLossKg = Math.round(
      dailyGuideExample.initial.startingWeightTrendKg - dailyGuideExample.person.targetWeightKg,
    );
    // LP の文の中に置くときは、区切りを入れたほうを使う
    const forgottenMealPhrases = "朝は|お茶漬けを|食べた";
    const forgottenMealText = removePhraseMarks(forgottenMealPhrases);
    return (
      <div class="lp">
        <section class="lp-band lp-hero">
          <div class="lp-wrap">
            {/* 「」の中は1つの言葉として読ませたいので、途中で折り返さない（大きさは site.css の .lp-hero h1 の @media） */}
            <h1>
              <span class="lp-nowrap">「今日はここまで食べていい」</span>
              <wbr />
              <span class="lp-nowrap">がわかります。</span>
            </h1>
            <p class="lp-lead">
              {breakAtPhrases(
                "あなたの|食事と|体重に|あわせて、|食べていい量を|毎週|調整する iPhone\u00a0アプリです。|毎朝の|体重測定と|食事の|写真撮影を|するだけで|大丈夫です。",
              )}
            </p>
            <div class="lp-actions">
              <AppStoreBadge href={appStoreUrl} />
              <p class="lp-secondary">
                {breakAtPhrases(
                  "30日間|無料、|支払い方法の|登録無しで|すべての|機能を|使えます。|勝手に|課金されません。|広告も|出ません。",
                )}
              </p>
            </div>
            <ol class="lp-steps">
              <li>
                <StepShot shot={stepShots["step-weigh"]} alt="今日の体重を記録するアプリの画面" />
                <b>{breakAtPhrases("体重を|量る")}</b>
                <span>
                  {breakAtPhrases(
                    "ヘルスケアと|同期します。|アプリから|入力する|ことも|できます。",
                  )}
                </span>
              </li>
              <li>
                <StepShot
                  shot={stepShots["step-photo"]}
                  alt="撮った食事の写真を送ったアプリの画面"
                />
                <b>{breakAtPhrases("食べる前に|撮る")}</b>
                <span>
                  {breakAtPhrases(`撮り忘れたら|「${forgottenMealPhrases}」と|書けば|OKです。`)}
                </span>
              </li>
              <li>
                <StepShot
                  shot={stepShots["step-guide"]}
                  alt="1日の目安が変わったと知らせるアプリの画面"
                />
                <b>{breakAtPhrases("目安が|合っていく")}</b>
                <span>
                  {breakAtPhrases("体重の|動きと|食べた量から、|1日の量を|毎週|計算し直します。")}
                </span>
              </li>
            </ol>
          </div>
        </section>

        <section class="lp-band lp-band-surface">
          <div class="lp-wrap lp-feature">
            <div>
              <h2>{breakAtPhrases("撮って|送るだけ。|撮り忘れたら、|書いて|送るだけ")}</h2>
              <p>
                {breakAtPhrases(
                  `写真を|送ると、|料理と|材料と|量を|読み取って|栄養を|出します。|撮り忘れたら、|「${forgottenMealPhrases}」と|書いて|送れば、|同じように|記録されます。`,
                )}
              </p>
              <p>
                {breakAtPhrases(
                  "コンビニの|ラーメンや|お弁当は、|パッケージの|栄養成分表示も|一緒に|写っていれば、|表示の|数字の|とおりに|記録します。",
                )}
              </p>
            </div>
            {/* 昼に撮って送ったあと、朝の記録を忘れていたのに気づいて書いて送った、アプリの画面の下のほう */}
            <div class="lp-plate app-timeline">
              <div class="app-own">
                <span class="app-own-time">12:30</span>
                <AppMealCard entry={{ kind: "photo", meal: curry }} />
              </div>
              <div class="app-own">
                <span class="app-own-time">12:42</span>
                <AppTextMeal text={forgottenMealText} meal={ochazuke} eatenTime="7:30" />
              </div>
              <AppComposer />
            </div>
          </div>
        </section>

        <section class="lp-band">
          <div class="lp-wrap lp-feature">
            <div>
              <h2>{breakAtPhrases("撮ったら、|あとは|まかせて|閉じられます")}</h2>
              <p>{breakAtPhrases("地下の|店で|昼ごはんを|食べた日の、|アプリの|動きです。")}</p>
            </div>
            <div>
              <LunchDay meal={curry} />
              <p class="lp-day-sum">
                {/* 時刻と「の」のあいだで折り返さない */}
                {breakAtPhrases(
                  "記録の|ために|アプリを|開いていたのは、|12:30\u00a0の|数秒だけです。",
                )}
              </p>
            </div>
          </div>
        </section>

        <section class="lp-band lp-band-surface">
          <div class="lp-wrap lp-feature">
            <div>
              <h2>{breakAtPhrases("栄養は、|材料ごとに|日本食品標準成分表|から")}</h2>
              {/* 見積もるのは何がどれだけかだけで、値は成分表から取り、合計は決まった式で出す（server/src/estimation/durable-object/create-estimation-provider/match-ingredients.ts） */}
              <ol class="lp-method">
                <li>
                  <b>{breakAtPhrases("料理と|材料と|量を|見積もる")}</b>
                  <span>
                    {breakAtPhrases("写真から、|料理と、|その材料と|グラム数を|見積もります。")}
                  </span>
                </li>
                <li>
                  <b>{breakAtPhrases("材料を|成分表の|食品に|合わせる")}</b>
                  <span>
                    {breakAtPhrases(
                      "材料ごとに、|文部科学省の|日本食品標準成分表|（八訂）|増補2023年から|近い|食品を|選びます。",
                    )}
                  </span>
                </li>
                <li>
                  <b>{breakAtPhrases("量を|かけて|足す")}</b>
                  <span>
                    {breakAtPhrases(
                      "100\u00a0g\u00a0あたりの|値に|量を|かけて、|合計を|出します。|量を|直せば、|計算し直します。",
                    )}
                  </span>
                </li>
              </ol>
              <p class="lp-fine">
                {breakAtPhrases("成分表に|近い|食品が|無い|材料は、|値を|見積もります。")}
              </p>
              <p>{breakAtPhrases("写真を|選ぶと、|材料と|量と、|値の|出どころが|見られます。")}</p>
            </div>
            <div class="lp-plate">
              <MealPhotoPicker />
            </div>
          </div>
        </section>

        <section class="lp-band">
          <div class="lp-wrap lp-feature">
            <div>
              {/* 「1日の目安」は GLOSSARY の語で、アプリの画面の名前を見せるときだけ使う（docs/agents/marketing.md）ので、見出しと手順では言い換える */}
              <h2>{breakAtPhrases("食べる量の|目安は、|毎週の|体重で|決め直します")}</h2>
              <p>{breakAtPhrases("最初の|目安が|ずれていても、|記録するほど|合っていきます。")}</p>
              <ol class="lp-method">
                <li>
                  <b>{breakAtPhrases("最初の|目安を|出す")}</b>
                  <span>
                    {breakAtPhrases(
                      "ヘルスケアに|直前の|28日の|食べた量と|体重が|あれば、|そこから|逆算します。|無ければ、|身長・|年齢・|性別と|活動量から|出します。",
                    )}
                  </span>
                </li>
                <li>
                  <b>{breakAtPhrases("毎週、|消費カロリーを|推定し直す")}</b>
                  <span>
                    {breakAtPhrases(
                      "その週に|食べた量と|体重の|動きから|推定し直します。|アプリでは|「推定消費カロリー」と|呼びます。",
                    )}
                  </span>
                </li>
                <li>
                  <b>{breakAtPhrases("目安を|決め直す")}</b>
                  <span>
                    {breakAtPhrases(
                      "推定し直した|消費カロリーと|目標から|次の週の|目安を|出し、|変わったら|知らせます。",
                    )}
                  </span>
                </li>
              </ol>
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
                `${dailyGuideExample.person.goalWeeks}週間で|${exampleLossKg}\u00a0kg\u00a0減量する|目標を|立てた|場合の|最初の|5週間です。|最初は|消費カロリーを|実際の|消費カロリーより|高く|推定して|しまいましたが、|週を|追うごとに|実際の|消費カロリーに|近い値を|推定できる|ように|なります。`,
              )}
            />
          </div>
        </section>

        <section class="lp-band lp-band-surface">
          <div class="lp-wrap lp-feature">
            <div>
              <h2>{breakAtPhrases("30日の|無料体験と|料金")}</h2>
              <p>
                {breakAtPhrases(
                  "アカウントを|作ってから|30日、|支払いの|登録なしで、|すべての|機能を|使えます。|終わっても、|自動で|サブスクリプションには|なりません。|続けたい|ときにだけ、|月額か|年額を|選びます。",
                )}
              </p>
              <p>{breakAtPhrases("アプリの|中に|広告は|出ません。")}</p>
            </div>
            <dl class="lp-ruled-list lp-prices">
              <div>
                <dt>月額</dt>
                <dd>
                  <b>{formatYen(subscriptionPrices.monthlyYen)}</b>
                  <span class="lp-secondary">税込</span>
                </dd>
              </div>
              <div>
                <dt>年額</dt>
                <dd>
                  <b>{formatYen(subscriptionPrices.yearlyYen)}</b>
                  <span class="lp-secondary">税込</span>
                </dd>
              </div>
            </dl>
          </div>
        </section>

        <section class="lp-band">
          <div class="lp-wrap">
            <h2>よくある質問</h2>
            <FrequentQuestionsList />
          </div>
          {/* バッジは1ページに1つなので、最後は文のリンクにする（#594 の13） */}
          <p class="lp-wrap lp-closing">
            <a href={appStoreUrl}>App Store で nu-tori を見る</a>
          </p>
        </section>
        <SoftwareApplicationJsonLd />
        <FrequentQuestionsJsonLd />
        <script src="/landing-a.js" defer />
      </div>
    );
  },
});

const StepShot = ({
  shot: { src, width, height },
  alt,
}: {
  shot: { src: string; width: number; height: number };
  alt: string;
}) => <img class="lp-shot" src={src} alt={alt} width={width} height={height} />;
