import { AppStoreBadge } from "../app-store-badge";
import { appStoreListing } from "../app-store-listing";
import { createLandingVariantPage } from "../create-landing-variant-page";
import { formatYen } from "../format-yen";
import { landingPageHead } from "../landing-page-head";
import { subscriptionPrices } from "../subscription-prices";
import { AppTextMeal } from "./landing-a/app-text-meal";
import { AppMealCorrection } from "./landing-a/app-meal-correction";
import { AppTodayIntake } from "./landing-a/app-today-intake";
import { halveMeal } from "./landing-a/halve-meal";
import { RecordFlow } from "./landing-a/record-flow";
import { AppPersonalNotes } from "./landing-a/app-personal-notes";
import { AppMealCard } from "./landing-a/app-meal-card";
import { exampleLabelMeal } from "./landing-a/example-label-meal";
import { examplePhotoMeals } from "./landing-a/example-photo-meals";
import { exampleTextMeals } from "./landing-a/example-text-meals";
import { AppComposer } from "./landing-a/app-composer";
import { FrequentQuestionsList } from "./landing-a/frequent-questions-list";
import { FrequentQuestionsJsonLd } from "./landing-a/frequent-questions-json-ld";
import { MealPhotoPicker } from "./landing-a/meal-photo-picker";
import { breakAtPhrases, removePhraseMarks } from "./landing-a/break-at-phrases";
import { SoftwareApplicationJsonLd } from "./landing-a/software-application-json-ld";
import { dailyGuideExample } from "./daily-guide/daily-guide-example";
import { WeeksFigure } from "./daily-guide/weeks-figure";

export const landingAPage = createLandingVariantPage({
  variant: "a",
  listing: appStoreListing,
  ...landingPageHead,
  Content: ({ appStoreUrl }) => {
    const curry = examplePhotoMeals.find(({ key }) => key === "curry");
    if (curry === undefined) {
      throw new Error("LP の見本のカレーライスが、見本の食事に無い");
    }
    const ochazuke = exampleTextMeals.find(({ key }) => key === "ochazuke");
    if (ochazuke === undefined) {
      throw new Error("LP の見本のお茶漬けが、書いた食事の見本に無い");
    }
    const exampleLossKg = Math.round(
      dailyGuideExample.initial.startingWeightTrendKg - dailyGuideExample.person.targetWeightKg,
    );
    const forgottenMealPhrases = "朝は|お茶漬けを|食べた";
    const forgottenMeal = {
      text: removePhraseMarks(forgottenMealPhrases),
      meal: ochazuke,
      eatenTime: "7:30",
    };
    const correctionPhrases = "カレー|半分|残しちゃった";
    const correctionText = removePhraseMarks(correctionPhrases);
    return (
      <div class="lp">
        <section class="lp-band lp-hero">
          <div class="lp-wrap">
            <h1>
              <span class="lp-nowrap">かんたん入力で</span>
              <wbr />
              <span class="lp-nowrap lp-emphasis">記録を習慣に</span>
            </h1>
            <p class="lp-lead">
              {breakAtPhrases(
                "写真を|1枚|撮るか、|ひとこと|書くだけの|食事記録アプリです。|栄養は|アプリが|調べて、|食べていい量を|あなたの|体重に|合わせて|毎週|決め直します。",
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
            <RecordFlow photoMeal={curry} labelMeal={exampleLabelMeal} textMeal={forgottenMeal} />
          </div>
        </section>

        <section class="lp-band lp-band-surface">
          <div class="lp-wrap lp-feature">
            <div>
              <h2>{breakAtPhrases("撮り忘れたら|書いて|送るだけ")}</h2>
              <p>
                {breakAtPhrases(
                  "食べる前に|1枚|撮って|送ったら、|アプリを|閉じて|食べはじめて|ください。|電波の|届かない|店でも|撮れます。|写真は|つながった|ときに|送ります。",
                )}
              </p>
              <dl class="lp-cases">
                <div>
                  <dt>撮り忘れたら</dt>
                  <dd>
                    {breakAtPhrases(`「${forgottenMealPhrases}」と|書いて|送れば、|記録されます。`)}
                  </dd>
                </div>
                <div>
                  <dt>残したら</dt>
                  <dd>
                    {breakAtPhrases(
                      `「${correctionPhrases}」と|書いて|送れば、|記録した|量が|変わります。|元にも|戻せます。`,
                    )}
                  </dd>
                </div>
                <div>
                  <dt>よく食べるものなら</dt>
                  <dd>
                    {breakAtPhrases(
                      "入力欄に|並ぶ|いつもの料理を|選んで|送れば、|撮らずに|記録できます。",
                    )}
                  </dd>
                </div>
                <div>
                  <dt>前と同じものなら</dt>
                  <dd>
                    {breakAtPhrases(
                      "前の|食事を|長押しして|「同じものを|記録」を|選べば、|撮らずに|記録できます。",
                    )}
                  </dd>
                </div>
                <div>
                  <dt>記録を忘れていたら</dt>
                  <dd>
                    {breakAtPhrases(
                      "いつもの|食事の|時刻を|過ぎても|記録が|無いときに、|通知で|知らせます。|通知は|オフに|できます。",
                    )}
                  </dd>
                </div>
              </dl>
            </div>
            <div class="app-timeline">
              <div class="app-own">
                <span class="app-own-time">12:30</span>
                <AppMealCard entry={{ kind: "photo", meal: halveMeal(curry) }} />
              </div>
              <AppMealCorrection text={correctionText} dish={curry.dish} />
              <div class="app-own">
                <span class="app-own-time">12:50</span>
                <AppTextMeal {...forgottenMeal} />
              </div>
            </div>
          </div>
        </section>

        <section class="lp-band">
          <div class="lp-wrap lp-feature">
            <div>
              <h2>{breakAtPhrases("正確さは|アプリの|仕事")}</h2>
              <ol class="lp-method">
                <li>
                  <b>{breakAtPhrases("AI が|材料と|量を|見積もる")}</b>
                  <span>
                    {breakAtPhrases("写真や|文から、|料理を|材料と|グラム数に|分けます。")}
                  </span>
                </li>
                <li>
                  <b>{breakAtPhrases("材料ごとに|成分表を|引く")}</b>
                  <span>
                    {breakAtPhrases(
                      "文部科学省の|日本食品標準成分表|（八訂）|増補2023年から|近い|食品を|選んで、|量を|かけて|足します。",
                    )}
                  </span>
                </li>
                <li>
                  <b>{breakAtPhrases("パッケージの|数字を|読む")}</b>
                  <span>
                    {breakAtPhrases(
                      "栄養成分表示が|写っていれば、|表示の|数字の|とおりに|記録します。",
                    )}
                  </span>
                </li>
                <li>
                  <b>{breakAtPhrases("ご飯や|麺の|量を|聞く")}</b>
                  <span>
                    {breakAtPhrases(
                      "カロリーが|大きく|変わる|主食の|量が|分からない|ときに|だけ|聞きます。|答えなくても|記録は|残ります。",
                    )}
                  </span>
                </li>
              </ol>
              <p class="lp-fine">
                {breakAtPhrases(
                  "成分表に|近い|食品が|無い|材料は、|値を|見積もります。|見積もりは|実際と|ずれる|ことが|あります。|材料と|量は、|あとから|直せます。",
                )}
              </p>
            </div>
            <MealPhotoPicker />
          </div>
        </section>

        <section class="lp-band lp-band-surface">
          <div class="lp-wrap lp-feature">
            <div>
              <h2>{breakAtPhrases("続けるほど|オーダーメイドの|目安")}</h2>
              <p>
                {breakAtPhrases(
                  "同じ|身長と|体重でも、|体が|使う|カロリーは|人によって|違います。|nu-tori は、|あなたが|食べた量と|体重の|動きから、|食べていい量を|毎週|計算し直します。",
                )}
              </p>
              <p>
                {breakAtPhrases(
                  "最初の|目安が|ずれていても、|記録するほど|合っていきます。|書き忘れの|ありそうな|日は、|計算から|外します。",
                )}
              </p>
              <p>
                {breakAtPhrases("体重は、|朝に|量って|入力するか、|ヘルスケアから|読み込みます。")}
              </p>
              <p>
                <a href="/daily-guide">食べていい量の出し方をくわしく見る</a>
              </p>
            </div>
            <div class="lp-figure">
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
          </div>
        </section>

        <section class="lp-band">
          <div class="lp-wrap lp-feature">
            <div>
              <h2>{breakAtPhrases("あなたの|食べ方を|覚えてくれる")}</h2>
              <p>
                {breakAtPhrases(
                  "会話に|書いた|好みや|事情を|覚えて、|次からの|提案に|生かします。|いつもの|作り方や|量は、|食事を|見積もる|ときの|手がかりにも|なります。",
                )}
              </p>
              <p>
                {breakAtPhrases(
                  "病名や|薬などは、|覚える前に|確認します。|覚えた|ことは|一覧で|見られて、|足す・|直す・|消すも|できます。|会話から|覚えるのを|止める|ことも|できます。",
                )}
              </p>
            </div>
            <AppPersonalNotes />
          </div>
        </section>

        <section class="lp-band lp-band-surface">
          <div class="lp-wrap lp-feature">
            <div>
              <h2>{breakAtPhrases("今日|あと|どれだけ|食べていいか|分かる")}</h2>
              <p>
                {breakAtPhrases(
                  "目標を|立てると、|あと|何\u00a0kcal\u00a0食べられるかと、|たんぱく質・|脂質・|炭水化物の|棒が、|アプリの|最初の|画面に|出ます。",
                )}
              </p>
              <p>
                {breakAtPhrases(
                  "残りの|カロリーは、|ホーム画面と|ロック画面の|ウィジェットでも|見られます。",
                )}
              </p>
              <p>
                {breakAtPhrases(
                  "食事を|記録すると、|次の|食事に|役立つ|ひとことが|届きます。|要らなければ|オフに|できます。",
                )}
              </p>
            </div>
            <div class="app-timeline">
              <div class="app-own">
                <span class="app-own-time">12:30</span>
                <AppMealCard entry={{ kind: "photo", meal: curry }} />
              </div>
              <p class="app-feedback">
                カレーは脂質が多めなので、夜は焼き魚や豆腐にすると、バランスがとれます。
              </p>
              <AppTodayIntake meals={[curry]} />
              <AppComposer />
            </div>
          </div>
        </section>

        <section class="lp-band">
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

        <section class="lp-band lp-band-surface">
          <div class="lp-wrap">
            <h2>よくある質問</h2>
            <FrequentQuestionsList />
          </div>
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
