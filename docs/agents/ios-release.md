# iOS のアプリの配布と実機の確認

## 配布

- Xcode Cloud のワークフローは「main から内部テスト」の1つ。枠（月 25 時間）に収めるため、main の `ios/` が変わったとき（と手で始めたとき）だけ動かし、アクションは Archive（Distribution Preparation は App Store Connect。App Store に出せるのはこれだけ）だけにする。配る先は内部テストのグループ「初回リリーステストユーザーグループ」。設定は Xcode の Report navigator の Cloud のタブで直す
- Xcode Cloud の秘密の値（`ios/ci_scripts/` が読む `SENTRY_AUTH_TOKEN` など）は、ワークフローの Environment に Secret で置く

## スクリーンショット

掲載情報、LP の手順の絵、考え方のページに使う生の画面は、撮る入口 `scripts/check ios-screenshots` で撮る。見本の場面の決まりは `ios/AGENTS.md` の「見本の場面」。

- 画面を変えたら撮り直す。Mac のセッションは手元で `scripts/check ios-screenshots` を回してよい。クラウドのセッションは `ios-ui-test.yml` を `target=ios-screenshots` で手で始め、成果物 `listing-raw-screens`（7日で消える）を落とす。既定のブランチに無いワークフローは手で始められないため、撮るワークフローをファイルに分けない
- 生の画面はリポジトリに置かない。合成の結果だけを置く

### 動画

App Store のプレビュー動画と LP の動画は、同じ録画から作る。録画は `scripts/check ios-preview-video` で撮る。

- 機種と状態の表示は `ios-screenshots` と同じ。シミュレーターの画面を録画しながら、見本の場面を順に操作する UI テストの `ListingPreviewVideo` だけを回し、`ios/.build/listing-video/preview-raw.mp4` に書き出す。ふつうの UI テストの回は `ListingPreviewVideo` を除く
- クラウドのセッションは、上のスクリーンショットと同じ道で `-f target=ios-preview-video` を渡して回し、成果物 `listing-preview-video`（7日で消える）を落とす
- 録画には、アプリが開く前とテストの前後も写る。使う所は録画を見て切り出す。録画も切り出した動画もリポジトリに置かない
- App Store のプレビューは 15〜30 秒、886×1920、30 fps 以下の H.264 で、ステレオの AAC 256kbps の音の道が要る（[App preview specifications](https://developer.apple.com/help/app-store-connect/reference/app-information/app-preview-specifications/)）。無音の道を足して書き出す

```sh
ffmpeg -ss <始め> -to <終わり> -i preview-raw.mp4 -f lavfi -i anullsrc=r=48000:cl=stereo \
  -vf "scale=886:1920,fps=30,format=yuv420p" -c:v libx264 -profile:v high -level 4.0 -b:v 11M \
  -c:a aac -b:a 256k -shortest app-preview.mp4
```

- 上げる欄は「iPhone with Dynamic Island (medium display)」。ほかの大きさは Apple がこれを縮めて使う

### medium の大きさで上げる

App Store Connect の版のページの iPhone の欄は「iPhone with Dynamic Island (medium display)」の1つだけで、1179×2556 と 1206×2622（と横向き）しか受け付けない（2026-11-04 に画面で確かめた。6.9 インチの欄は無かった）。上げるのは `site/src/app-store-screenshot-images/medium/` の画像。撮り直しと合成の作り直しはしない（`site/AGENTS.md` の「合成する」）

## App Store に出す

App Store Connect の画面の名前は英語のまま書く（`docs/agents/read-app-store-connect.md`）。

版は毎週水曜に、その時点の main に入っているアプリをそのまま出す。どの機能をどの版に入れるかは決めず、途中の機能は隠したまま main に入れる（`docs/agents/issue-tracker.md` の「何本もの PR にまたがる機能」）。前に出した版のあとにアプリに入る変更が無い週と、前の版が審査中の週は出さない。整えるのは予定のタスクが回す `weekly-release` のスキルで、開発者は Draft Submission の「Submit for Review」を押すだけにする。

**Why:** どの版に何を入れるかを考える余裕が無く、できたものから出したい。審査があり全自動にはできないので、毎週決まった日に main をそのまま出し、開発者の手を Submit の1回にした（2026-12-09 に開発者が決めた）

### 鍵

版を整えるのは、チームのキーで役割 App Manager の鍵（`NU_TORI_ASC_RELEASE_KEY_ID`・`NU_TORI_ASC_RELEASE_ISSUER_ID`・`NU_TORI_ASC_RELEASE_PRIVATE_KEY`）で、`scripts/app-store-connect-release prepare` だけが使う。開発者が Mac で `scripts/app-store-connect-release-key-wizard` を回して作り、Mac と環境 `nu-tori` に置く。GitHub には置かない。

- App Manager にするのは、版にビルドを選ぶ、リリースの方法を選ぶ、版を Draft Submission に入れるのが、Account Holder・Admin・App Manager にしかできないため（`docs/research/app-store-connect-listing-write.md`）。Marketing の鍵では、開発者が毎週4つの操作を手でやることになる
- App Manager は審査に出す・公開する・価格を変えるもできる。鍵の側では絞れず、送れる口はスクリプトが絞っているので、スクリプトを通さずに、この鍵で API を呼ばない

### 掲載情報と設定を入れる

掲載情報（文言・審査へのメモ・スクリーンショット）はエージェントが写す（`docs/agents/app-store-listing-sync.md`）。版を作って掲載情報を写すのは `weekly-release`。一度入れれば変わらない設定は開発者が入れ、`weekly-release` は触らない。

- 一度入れれば変わらない設定の答えを変えるときは、出どころを読んで App Store Connect を直す。App Privacy は「[App Privacy の回答の表を作る](https://github.com/gn-t-k/nu-tori/issues/861#issuecomment-6548836403)」の解決コメントの表、Age Rating は「[App Store の掲載情報を決める](https://github.com/gn-t-k/nu-tori/issues/597#issuecomment-6406051504)」の解決コメントの 12（Health or Wellness Topics だけが当たり、9+ になる）
- 次の版を出すときは、`weekly-release` が版を作ったあと、Draft Submission に入れる前に、`scripts/app-store-connect-listing apply --text` と `apply --screenshots` で掲載情報を写す。Draft Submission に入れた版（`READY_FOR_REVIEW`）はスクリーンショットを変えられないため（`docs/research/app-store-connect-listing-write.md` の問い2）。手で「Add for Review」を押すときも、写してから押す。一度入れれば変わらない設定には触らない
- 「App Review Information」の「Sign-in required」を外すのは、この欄がデモアカウントを渡すためのものだから。nu-tori は Sign in with Apple だけで、デモアカウントを渡さない（#597 の解決コメントの 13）。審査の人は自分の Apple アカウントでサインインし、その道は App Review Information の「Notes」（掲載情報のモジュールの `reviewNotes`。`apply --text` が写す）に書く
- Content Rights で、第三者のコンテンツを含み、使う権利があると答えるのは、日本食品標準成分表の値を見せるから。その利用に許諾は要らない（`docs/research/launch-legal-checks.md` の問い3）
- 著作権の欄の氏名と、App Review の連絡先は、リポジトリにも Issue・PR にも書かない

### 出すビルドを確かめる

審査に出すたびに、主な流れを実機で通し直さない（アカウントを作り直すことを含む）。主な流れは機能ごとに UI テストとサーバーのテストで確かめ、Apple の部品とのつなぎ目は、下の「実機の確認」で確かめてある（Sign in with Apple は、サインインの入口を変えたときに TestFlight の版で確かめる。`verify-ios` の `features/account.md`）。審査に出す前に、エージェントが次を確かめ、出すビルドの番号と結果を出す作業の Issue に書く。

- 出すビルドのコミットの `ios/NuTori/Trial/` に、`TrialBuild.swift` のほかのファイル（試作）が残っていない。コミットは、Xcode Cloud の回（`docs/agents/read-app-store-connect.md`）のうち、`/v1/ciBuildRuns/<id>/builds` の `version` が出すビルドの番号と同じ回の `sourceCommit.commitSha` で引き、`git ls-tree --name-only <コミット> ios/NuTori/Trial/` で見る（`docs/agents/decisions.md` の「アプリの見た目と動きを実機で比べる試作」）
- 出すビルドが TestFlight の内部テストに配られている（`docs/agents/read-app-store-connect.md` の、TestFlight に配られたか）
- main の `deploy.yml` の最後の回が success で、出すビルドの番号が main の `server/wrangler.jsonc` の本番の `MINIMUM_APP_BUILD` 以上
- `/v1/apps/<app>` の `subscriptionStatusUrl` と `subscriptionStatusUrlForSandbox` が、本番の routes（`server/wrangler.jsonc`）と通知の経路（`server/src/http/app-store-server-notification-routes/`）から組んだ URL を指し、`subscriptionStatusUrlVersion` と `subscriptionStatusUrlVersionForSandbox` が `V2`
- サイトのページ `sitePages`（`site/src/site-pages.ts`。`site/AGENTS.md` の「ページを足す」）のうち `kind` が `public` のページと `/` が、本番で 200 を返す
- 出すビルドで、Sentry の新しい課題と、TestFlight のクラッシュのフィードバックが無い
- 前に出した版のあとに、エージェントが merge したフェーズ2の PR（`agent-merged` のラベル。`docs/agents/review.md` の「フェーズ2」）が入っていれば、その一覧を開発者に見せ、出すビルドを TestFlight で使って困ったことが無いかを聞く
- LLM の費用の上限は審査のたびには開発者に聞かない。`docs/agents/production-incidents.md` の「費用の知らせ」に、開発者が Console で確かめた日がある。上限・知らせの額・自動の補充を変えたときと、Anthropic の知らせが来たときだけ、開発者に確かめてもらってその日を書き換える

**Why:** 審査に出すビルドで主な流れを全部、実機で通し直すチケット（#864）を切ったが、項目はどれも自動テストか機能ごとの実機のチケットで確かめてあり、出すたびにアカウントを作り直す手間に見合わなかった（#864 の解決コメントに、項目と確かめた場所の対応がある）

**Why:** LLM の費用の上限はエージェントの鍵で読めず（個人のアカウントでは Admin API が使えない。`docs/research/anthropic-cloudflare-cost-api.md`）、審査のたびに開発者に聞いて、そのたびにスクリーンショットを送ってもらっていた。上限に届けば読み分けの失敗が Sentry の知らせで分かる（`docs/agents/server-llm.md`）ので、変えたときだけ確かめれば足りる

### 審査に出す

審査に出すものは、1つの Draft Submission（下書きの提出。画面の右下の「Draft Submissions」から開く）に集めてから、まとめて出す。毎週の版は `scripts/app-store-connect-release prepare` が版を Draft Submission に入れ、開発者は 4 だけを押す。1〜2 は、サブスクリプションの商品かグループを新しく足したときだけ要る。版のページに、サブスクリプションを選ぶ欄は無い（2026-11-04 に画面で確かめた）。

1. 月額（`app.nu_tori.subscription.monthly`）と年額（`app.nu_tori.subscription.yearly`）の商品のページ（Monetization → Subscriptions → グループ「nu-tori」→ 商品）の「Review Information」の「Screenshot」に、課金画面の画像を上げて「Save」を押し、「Add for Review」で Draft Submission に入れる。画像は、版のスクリーンショットと同じく medium の大きさ（1206×2622 など）でないと受け付けない。テストユーザーのアカウントは課金画面を開けないので、開発用のサーバーにつないだデバッグビルドで撮る（#718）
2. Subscriptions のページで「Edit」を押し、グループ「nu-tori」を選んで「Add for Review」で同じ Draft Submission に入れる（Apple の「[Submit an In-App Purchase](https://developer.apple.com/help/app-store-connect/manage-submissions-to-app-review/submit-an-in-app-purchase/)」）。グループが入っていないと、Draft Submission に「Your auto-renewable subscription must be submitted with its subscription group」と出て出せない
3. 版のページで「Build」に上の「出すビルドを確かめる」で確かめたビルドを付け、「Add for Review」で同じ Draft Submission に入れる（毎週は `prepare` がやる。`prepare` の `手でやること` に出たときだけ手でやり、押す前に上の「掲載情報と設定を入れる」のとおり掲載情報を写す）
4. Draft Submission で、版・サブスクリプション・グループがそろっていることを見て「Submit for Review」を押す

- 却下されてビルドを出し直すときは、却下された版のマイルストーンの PR を新しい番号のマイルストーンへ移す
- 審査が通ると、開発者の手を待たずに公開され、7日かけて段階的に広がる。版と時機をそろえたい LP の PR は、公開を見てから merge する。困ったことが起きたら、App Store Connect で段階的リリースを止められる（Pause Phased Release）
- 版の番号（`MARKETING_VERSION`）は、直しだけなら3つ目、機能を足したら2つ目を上げる（`scripts/app-store-connect-release bump patch|minor`）。番号はビルドに入るので、出す前に決めておく。版を整えたあとに3つ目を上げるのと、2つ目の上げ忘れに気づくのは `weekly-release`
  - 機能を足す PR は、main の番号の2つ目が前に出した版（`scripts/app-store-connect-release plan` の `lastSubmitted.versionString`）と同じなら、同じ PR で2つ目を上げる
- 審査で却下・指摘されたら、指摘の文と返事を `ready-for-human` の Issue に残す

### 審査の人への返事の下書き

審査で「サブスクリプション切れの状態を見せて」と指摘されたら、アカウントを削除して同じ Apple ID でサインインし直すよう返事で案内する。作り直したアカウントは無料体験が無く、最初からサブスクリプション切れになる（「[仕様: 課金](https://github.com/gn-t-k/nu-tori/issues/647)」の作り直したアカウント）。コードと管理の口は足さず、テストユーザー（`test_users`）は使わない（いつもサブスクリプション中と同じに扱う旗で、切れの状態を作れない）。

審査の人とのやりとりは英語なので、英語で書く。アプリの文言は日本語のまま引き、英語の訳を添える。審査へのメモ（掲載情報のモジュールの `reviewNotes`）と道の書き方をそろえ、どちらかを直したらもう一方も直す。

```text
Thank you for reviewing nu-tori.

nu-tori uses Sign in with Apple only, and a new account starts a 30-day free trial. You can see the app with an expired subscription by deleting your account and signing in again with the same Apple Account:

1. Tap the person icon at the top right of the timeline to open the Account screen (アカウント).
2. Tap "アカウントを削除" (Delete Account) at the bottom of the screen, and confirm.
3. Sign in again with the same Apple Account.

The free trial is available only once per Apple Account, so the new account starts without a free trial, with an expired subscription. The timeline shows the notice "無料体験はありません" (No free trial), and the message field cannot be used.

4. To reach the purchase screen, tap "撮って記録するには、サブスクリプションが必要です" (A subscription is required to record with photos) above the message field, or tap "サブスクリプション" at the top of the Account screen. Our production server accepts Sandbox purchases.
```

## 実機の確認

Apple の部品（ヘルスケア、カメラ、通知、写真の読み込み、StoreKit）とのつなぎ目は、実機で確かめる。項目ごとに、テスト用の iPhone の UI テストで自動で回すものと、人が確かめるものに分ける。

- 確かめるのは、ヘルスケア、カメラ、通知、写真の読み込みに触れた PR をマージしたあと。人が確かめる項目は、確かめる Issue（`docs/agents/issue-tracker.md` の「実機で確かめる Issue」）に、どこを押して何が見えれば合格かの形で並べる

### 自動で回す

- 入口は `NU_TORI_TEST_DEVICE=<テスト用の iPhone の UDID> scripts/check ios-device-test`。テスト用の iPhone を Mac にケーブルでつなぎ、ロックを外して回す。回すのは `ios/NuToriUITests/*OnDeviceUITests.swift`
- テスト用の iPhone は、健康データも写真も無い端末にする（#1157）。用意できるまで（#1170）は、この入口は回せない。開発者の iPhone では回さず、`NU_TORI_TEST_DEVICE` にその UDID を渡さない。テストが端末のヘルスケアを読み書きし、画面とログに写るため（ADR-0010）
- 許可のシートは別のプロセス（`com.apple.HealthPrivacyService`）にあり、`UIA.Health.` で始まる識別子で押せる。ヘルスケアアプリ（`com.apple.Health`）も同じ識別子で読める

### 人が確かめる

- ヘルスケアは、「[ヘルスケアの読み書きの対応表](https://github.com/gn-t-k/nu-tori/issues/27)」の追記の「実機で確かめるまで見込みのもの」に加えて、他のアプリの当日の体重で通知が取り消されることを確かめる。nu-tori を閉じてヘルスケアアプリで体重を手入力すると、その日の体重の通知が取り消され、開くと体重のボタンが目立たない。MacroFactor で入れても同じになる
- 「実機で確かめるまで見込みのもの」と上の項目のうち、自動の道に移せる見込みのものと、移せないもの。移したらここから消す
  - 移せる見込み: 組で書いた栄養と、組の中のサンプルが統計に一度だけ入ること、組を置き換え・消したときの中のサンプル（ヘルスケアアプリの栄養の画面で読む）。同期 ID で書き直しても二重にならないこと（ヘルスケアアプリの記録の一覧の数で読む）。ヘルスケアアプリで消したものが戻らないこと（ヘルスケアアプリの一覧で消してから nu-tori を開き直す。消す操作は壊れやすい）。あとから読み取りを許可したとき・期間を広げたときに過去分が返ること（許可を消して、許可のシートの期間のページで選び直す）。他のアプリの体重で通知が取り消されること（ヘルスケアアプリの「データを追加」で入れる。iOS の版で画面が変わると壊れやすい）
  - 移せない: MacroFactor で入れたときと、MacroFactor に届くか（ほかの会社のアプリで、アカウントが要る）。nu-tori が書いた体重を他のアプリが書き戻さないこと（ほかのアプリが要る）。ヘルスケアのサンプルの UUID が端末をまたいで同じこと（端末が2台要る）。期間を狭めたとき（設定アプリの操作）
- 課金は、人が確かめる。購入のシートの承認は横のボタンで、XCUITest から押せないため（`docs/research/device-ui-test-purchase.md`）
- 栄養は、ヘルスケアアプリに nu-tori の食品の組として入っていれば合格にする。MacroFactor・FoodNoms が取り込むかは確かめない。どちらも取り込み方がアプリ側の決まりに左右される（MacroFactor は日の合計を Nutrition のページにだけ出し、その日に MacroFactor で記録があると取り込まない。`docs/research/healthkit-foodnoms-macrofactor.md`）

## クラッシュを調べる

クラッシュの知らせ（TestFlight の「クラッシュしました」、Sentry の新しいエラー、問い合わせ）を受けたら、次の順にクラッシュログを探す。

1. Sentry: `scripts/sentry` で課題を探し、スタック・版・OS・件数を読む（使い方は `docs/agents/read-sentry.md`）。クラッシュは、落ちた次にアプリを開いたときに送られる
2. 開発者の iPhone が Mac につながっているとき: 端末のクラッシュログを直接取る。Sentry に届く前でも読める

   ```bash
   xcrun devicectl list devices
   xcrun devicectl device info files -d <UDID> --domain-type systemCrashLogs | grep -i nutori
   xcrun devicectl device copy from -d <UDID> --domain-type systemCrashLogs --source <パス> --destination <置き場>
   ```

   `.ips` は1行目が要約の JSON、2行目からが本体の JSON。本体の `faultingThread` の `frames` と、スレッドの `queue` を読む
3. 一般の利用者で Sentry に無いとき: 利用者に、設定 → プライバシーとセキュリティ → 解析と改善 → 解析データ から `NuTori-*.ips` を共有してもらう。App Store Connect のクラッシュ（「App デベロッパと共有」をオンにした人の分）も見る。TestFlight のテスターがクラッシュのときに送ったフィードバックとログは、`scripts/app-store-connect` で読める

原因が分かったら直す PR を出す。シミュレーターで確かめられないもの（バックグラウンドの起動など）は、このファイルの「実機の確認」に従い、確かめる手順と合格の条件を `ready-for-human` の Issue に書く。手順は、TestFlight の版をふつうに使ったあとに、エージェントが 2 のクラッシュログを見れば済む形を先に考える。

## 古いビルドの締め出し

最低バージョン（受け付けるいちばん古いアプリのビルド番号。本番の `server/wrangler.jsonc` の `MINIMUM_APP_BUILD`）より古いビルドは締め出される。仕組みの正本は「[強制アップデートの仕様（#223）](https://github.com/gn-t-k/nu-tori/issues/223)」。

### 締め出すかの線引き

古い版で困ったことが起きたら、次の順で決める。

1. サーバーの値で止められるなら、サーバーの応答で止める
2. 止められず、データか安全を損なうなら、締め出す。損なうものは、記録を壊す書き込み、脆弱性、API を古い形のまま残せない変更
3. それ以外は、直した版を出して自動アップデートを待つ

締め出しは、締め出したビルドが送り待ちに積んだ書き込み（電波の無いあいだの記録、裏で取り込んだ体重）を止めない。上げた版が今の形に直して送り、サーバーはどのビルドが書いたかを知らない。記録を壊す値を書くビルドは、締め出すのに加えて、その値をサーバーの検査で断る（1）

### 最低バージョンを上げる手順

- 上げるのは、上げた先の版を配り終えてから。App Store なら公開したあと、TestFlight なら使えるようになったあと。配り終えたかは `scripts/app-store-connect` で TestFlight のビルドの状態を読んで確かめる（`docs/agents/read-app-store-connect.md`）。App Store に公開したかは App Store Connect を手で見て確かめる
- 上げる値は、締め出したい版の次の、配り終えた版のビルド番号
- `MINIMUM_APP_BUILD` を直す PR を出し、マージしてデプロイすると効く。PR の本文に、なぜ上げるか（線引きのどれに当たるか）を書く
- 下げれば締め出しは解ける。締め出された端末は、次に開いたときか前に出たときの同期の要求で解ける
