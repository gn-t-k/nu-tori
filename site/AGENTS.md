# site

`nu-tori.app` のページ。書く・直すときは `docs/agents/privacy.md` も読む。

## ページを足す

1. `src/pages/<名前>-page.tsx` に `SitePage`（`src/site-page.ts`）を1つ書く。`outputPath` は末尾のスラッシュ無し（`/terms` → `terms.html`）にする
2. `createSitePages`（`src/create-site-pages.ts`）の並びに足す。それだけで書き出し・`sitemap.xml`・足のリンクに出る

- `public/landing-a.js`（LP の版 a の見本、#660）は、書き出しで作った中身から選んだものを見せて文を入れ替えるだけにする
- 計測は外枠（`src/site-layout.tsx`）の Cloudflare Web Analytics のビーコンだけにし、LP に PostHog・Sentry は入れない

### 考え方のページを足す

1. `src/learn/articles/<名前>.tsx` に、1問の形 `LearnArticle`（`src/learn/learn-article.ts`）を1つ書く。本文は一次の出典にあたって自分の言葉で書き、参考のページの文は写さない。nu-tori の計算の決まりは、当たる主張の「nu-tori では」に地の文で書く
2. 並び（`src/learn/learn-articles.ts` の `learnArticles`）の、アプリで出会う順の位置に1行足す

節の並び・リンク・集めた出典は並びから作るので、1問のファイルには書かない。

## LP の版を足す・外す

- 足す: `src/pages/landing-<版>-page.tsx` に `createLandingVariantPage`（`src/create-landing-variant-page.tsx`）で版のページを1つ書いて `createSitePages` の並びに足し、`wrangler.jsonc` の `LP_VARIANTS` に版の名前を1つ足す。その版のダウンロード数は、App Store Connect のキャンペーン `ct=lp-<版>` で見る
- 外す: `LP_VARIANTS` から名前を消す
- バッジは `AppStoreBadge`（`src/app-store-badge.tsx`）で置く

## 告知を足す

1. `src/announcements/<出した日>-<英小文字の名前>.tsx`（例: `2026-11-03-sync-outage.tsx`）に `Announcement`（`src/announcement.ts`）を1つ書く。問い合わせ先は告知のページが足すので書かない
2. 書いたら `scripts/check site` を回し、`pnpm exec vite build` で書き出した `dist/announcements.html` を開いて文を読む。main に入れれば `deploy-site.yml` が出す

- 公表には特定の個人が分かること（アカウント ID、漏れた中身、ユーザーの記録）を書かない（`docs/agents/production-incidents.md`）
- 告知ごとのページは作らない

## 掲載情報を直す

掲載情報の正本は、スクリーンショットのほかの欄（審査へのメモなどを含む）が `src/app-store-connect-listing.ts`、スクリーンショットの見出しと並びが `src/app-store-screenshots.ts`。変える順は `docs/agents/marketing.md` の「掲載情報の置き場と変える手順」。

- 文言の欄（サブタイトル、プロモーション用テキスト、説明文、見出し）は `ListingCopy`（`src/listing-copy.ts`）で書き、仮の文は `status: "draft"`、決めた文は `"final"` にする
- 説明文の URL は、`sitePages` に載る公開のページから作る（`publicPageUrl`）。URL を手で書かない
- 欄を足したら、`AppStoreConnectListing` の型に足し、上限や決まりがあれば `src/listing-rule-violations.ts` に1つ足して、外れたときに挙がるテストを `src/listing-rule-violations.test.ts` に足す。文言の欄なら `draftListingFields` にも足す
- スクリーンショットの見出しで色を変える要の語は、見出しの文に印を入れず `emphasis` の欄に書く

## 合成する

合成のコマンド（`screenshots/compose-screenshots-command.ts`）は、生の画面から、LP の手順の絵（Apple の端末の枠に入れる）と、掲載用のスクリーンショット（枠は使わない。App Store Connect に上げる medium の大きさのものを含む）を書き出す。

- 回し方: `site/` で `node screenshots/compose-screenshots-command.ts <生の画面のフォルダ>`。`--landing-only` で LP の絵だけ、`--listing-only` で掲載用だけを書き出す。書き出した画像と JSON をコミットし、生の画面はコミットしない
- 掲載用の生の画面のうち、`meal-correction` は `UndoMealCorrectionsUITests` の「返事と一緒に直った食事」、`meal-feedback` は `AnswerMealFeedbackSettingUITests` の「知りたいことを選んだあとの食後のフィードバック」、`amount-question` は `AnswerAmountQuestionUITests` の「ご飯の量を聞く食事のカード」、`usual-dishes` は `PreviewUsualDishesAgainstGuideUITests` の「いつもの料理を載せて目安の内に収まる残り」、`personal-note-remembered` と `personal-notes` は `RememberFromConversationUITests` の「会話で伝えて覚えた習慣」と「会話から覚えた好みと習慣の一覧」のスクリーンショットを、その名前で置く。ほかは見本の場面から撮る
- 掲載用は、全部の枚を横に並べた1枚の絵（`screenshots/listing-strip-html.ts`）を1枚ずつ切って作る。1〜3枚目は切れ目をまたいでつながって見えるので、並びを変えない。字と画面は切れ目に掛けない
- 生の画面を撮り直したら、書き出した絵を見て、`listing-strip-html.ts` の切り出す四角と、食事の時刻を描き直す位置（どちらも 1320×2868 の画面の座標）を合わせ直す。見本の場面の食事はどれも 9:41 なので、並べて見せる食事の時刻だけ朝と昼に描き直している
- 端末の枠（LP の手順の絵だけ）: Apple Design Resources（https://developer.apple.com/design/resources/）の iPhone の枠の PNG を、開発者が自分で使用許諾に同意して落とし、`screenshots/bezel/iphone.png` に置く。別の置き場の枠は `--bezel <PNG>` で渡す。使用許諾が配り直しを禁じるので、枠の画像はリポジトリにも Issue・PR にも置かない。枠は手を加えずに使い、生の画面と同じ機種（6.9 インチ）の枠を選ぶ
- 枠の無いクラウドのセッションでは、LP の手順の絵を作らない（iPhone の絵を自分で描かない。#649）。枠のある Mac で回すよう開発者に頼む。掲載用は `--listing-only` でクラウドでも作れる
- 書き出したら、絵を Artifact に載せて開発者が見る（見た目はテストしない）

## 確かめる

- ページのテストの継ぎ目は1つ（`src/worker.test.ts`）。書き出した `dist` と Worker を動かして要求を投げ、状態・ヘッダー・Cookie・本文に含まれるリンク（ページの中の目印の id を含む）を見る。ページの部品の単体テストと、Hono の経路を直に叩くテストは書かない
- 合成のコマンドのテストは、書き出したファイルの名前と枚数、画像の大きさと透過の有無、JSON の大きさだけを見る。合成の HTML と CSS の中身は見ない
- 掲載情報のテストは、今の値が決まりに外れないことと、外れたときに決まりの名前が挙がることを見る。文言の正しさは見ない
- 文言と見た目はテストせず、書き出したページを開いて見る
