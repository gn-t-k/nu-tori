# ios

nu-tori の iPhone アプリ（SwiftUI、ADR-0004）。

## 構成

- 画面を持たないロジック（アプリの流れや画面の移り方を含む）は、ローカルの Swift パッケージ `NuToriCore/` に置き、Core のテストで確かめる。タイムラインの記録は `@Query` で読まず、`TimelineCache` から受け取る（`@Query` だと同期の保存のたびに、変わっていない種類までメインスレッドで読み直して画面が固まる）。`TimelineScreenContainer` はそれを `TimelineSnapshot` に渡すだけにし、画面の中で記録を組まない
- 記録の種類ごとに、`NuToriCore/Sources/NuToriCore/`・`NuToriCore/Sources/NuToriAPI/`・`NuTori/` とテストのターゲットに同じ名前のフォルダ（`WeightRecord/` など）を切り、その種類だけにかかるものを入れる。同期の共通のものは `Sync/`、タイムラインは `Timeline/` に置く。機能を第一の軸にしなかった理由は「[コードの置き方を、機能ごとに縦に切るかを決める](https://github.com/gn-t-k/nu-tori/issues/153)」の解決コメント
- 端末の SwiftData は2つの置き場に分ける（[ADR-0022](../docs/adr/0022-device-cache-and-pending-writes-in-separate-stores.md)）
  - キャッシュ（`CacheStore`）: サーバーの写しなので移行を持たず、形が合わず開けないときは置き場ごと消して全部取り直す。あるモデルに欄を足すときは、省略できる型にするか、宣言に初めの値を書く（`init` の中だけでは足りない）

    **Why:** 初めの値の無い欄を足した 2.0.0 で、更新して最初に開くと、取り直しが終わるまで前の記録が1件も出なくなった（切る前に見つけた）
  - 送り待ち（`PendingStore`）: `PendingStoreMigrationPlan` の版つきのスキーマで移行する。形を変えるときは、版ごとのモデルの写しを固めたまま次の版を足し、`docs/agents/ios-mac.md` の「置き場の移行を実機で確かめる」を開発者に頼む。送り待ちは「種類の名前＋中身」（`PendingEntry`）で持つので、種類を足しても形は変わらない。種類の名前（NuToriCore の `RecordKindName` の rawValue）を変えると移行が要る
  - 送り待ちとキャッシュに書く道は箱の `apply` の1本で、ヘルスケアの取り込みと UI テストの準備もそこを通す
- 食事の写真（`MealPhotos`）: この端末にしか無い元の写真、送る縮小版、まだ送っていない入力欄の写真と文はバックアップの対象（Application Support）に、取りに行き直せる縮小版は Caches に置く
- サインインの状態（NuToriCore の `AccountSession` が読み書きする）
  - セッションのトークン: キーチェーン（`app.nu-tori.session`、`AfterFirstUnlockThisDeviceOnly`）にだけ置く。キーチェーンはアプリを消しても残るので、入れ直した最初の起動で消す。サインインし直す印を立てるとき（401、サインアウト、Apple の資格の取り消し）と全消去でも消す
  - UserDefaults のサインインの記憶（`UserDefaultsSignInDeviceStore`）: 開いたかの印は入れ直しを見分けるためのもので、消さない。アカウント ID と Apple の利用者 ID、サインインし直す印、同期の端末 ID は、全消去（`docs/agents/sync.md` の原則2）で消す。サインインし直す印は、サインインでも消す。全消去するかは、サインインで受け取ったアカウント ID がこのアカウント ID と違うかだけで決める
  - 締め出しの記憶（`UserDefaultsAppLockoutStore`）: 締め出された版の番号。サーバーが受け付けたときと、版が変わった最初の起動で消す。全消去では消さない
- 食事と体重の通知の控え（`UserDefaultsReminderHistoryStore`）: サインアウトで消す
- `ios` の下を探すときは、Grep の道具か `git grep` を使う。`NuToriCore/.build` などのビルドの置き場が数 GB ある

## 端末で行うもの

ルートの `AGENTS.md` の「リポジトリ全体の決定」の基準に当たるものだけを端末で行う。今の一覧:

- 記録をまとめて見せるための計算: 材料の量からの栄養と、料理・食事への合計、料理の量を直したときの材料の量の比例、1日の丸・1日の残り・日のまとめ・週の振り返り・目標の画面の中身、習慣トラッカー、日と週の区切り、体重の日の代表値と傾向、目標の状態
- その日の1日の目安の引き方と、その日が目標の休みか（`DailyGuideForDay`）: 基準1。電波が無くても休みの終わった日から元の目安に戻し、1日の丸・1日の残り・日のまとめを目安と比べて見せるため。手順と入力と期待値はサーバーと同じ（`docs/agents/shared-rules.md` の「その日の1日の目安」）
- 食べた量と1日の目安の比べ（`DayAgainstGuide`）: 基準1・2・3。電波が無くても、料理を載せるたびに、ウィジェットでも、残り・目安どおり・超過を見せるため。手順と入力と期待値はサーバーと同じ（`shared/daily-guide-band.json`）
- 全部書けた日の見分け（`FullyRecordedDays`）と、2週間の平均（`TwoWeekSummary`）: 基準1。電波が無くても「食べた量」のシートで見せるため。見分けの手順と入力と期待値はサーバーと同じ（`docs/agents/shared-rules.md` の「全部書けた日」）。平均と目安を比べる1日より狭い幅と、「不明」にする線は端末だけが持つ
- ペース（`Pace`）: 基準1。電波が無くても1日の丸・日のまとめ・目標の画面・週の振り返りで見せるため。手順と入力と期待値はサーバーと同じ（`docs/agents/shared-rules.md` の「ペース」）
- 記録忘れの通知の予約と、体重の知らせを出すか・答えるかの判断（`MissedWeightRecordPlan`）: 基準3。アプリが開かれていないときや電波が無いときにも、ローカル通知で届け、取り消すため。判断は NuToriCore の1か所に置き、アプリのターゲットは出来事を知らせるだけにする
- 食事の通知の予約（`MealReminderPlan`）: 基準3。体重の通知と重ねないよう、体重の通知と同じ `RecordReminderWatch` がまとめて予約し直す
- 目標を立てる知らせを出すか・答えるかの判断（`GoalSetupNoticeKeeper`）: 基準1。電波が無くても、目標が無いことをその場で知らせるため
- 目標の設定の流れ（`GoalSetupFlow`）: 基準1・2。電波が無くても向きと期限に答えて止まり、目標体重の答えを待つあいだも動かせるため。期限の幅の正本は `shared/accepted-deadline-days.json`（`docs/agents/shared-rules.md` の「受け付ける期限」）
- 入力の検証: 受け付ける値の範囲、体重の打ち間違いの判定
- 観測を始めてよいかの判定: オフへの切り替えが電波が無くてもその場で効くため
- 送る写真の、食事への分け方（`MealDraft.meals`）: 基準1
- 無料体験とサブスクリプションの今日での状態（`SubscriptionStanding`）: 基準1・3。電波が無くても、日付が変われば残りの日数と切れたことを描くため。残りの日数の数え方は `SubscriptionStanding` のコード
- 無料体験とサブスクリプションの知らせを出す日（`SubscriptionNotice`）: 基準1・3。サーバーは知らせを書かず、電波が無くても日付が変われば出すため
- App Store の評価をお願いする週（`AppStoreRatingGuide`）: 基準1。届いている記録だけで決まり、週の振り返りのカードと同じ時に描くため
- 締め出しの記憶（`AppLockout`）: 基準1。電波が無いと締め出されたことが見えず、古い版で記録を書き足してしまうため

材料の量の比例は端末だけが持ち、比例させた結果をサーバーに送る。目標と目安の計算、いつもの時刻の学習、写真と文章からの推定はサーバーで行い、端末は結果（材料の栄養の値まで）を受け取る。

- 1日の目安が変わった理由は、サーバーが見直しに書いた主な理由をそのまま使い、何週もまとめて見直したときも端末で比べ直さない
- 文に出すだけのサーバーの決まりの値（1週間に変える1日の目安の上限など）は、計算に使わないので `shared/` に置かず、`DailyGuide` などの定数に正本のサーバーの名前を添えて持つ。添え方と、`scripts/check` で値のずれを見つけることは `docs/agents/shared-rules.md` の「サーバーを正本にする写し」

## 対応する iOS

- 今の最低対応版の理由は「[iOS の最低対応版を 26 に下げる](https://github.com/gn-t-k/nu-tori/issues/86)」の解決コメント
- iOS 27 からの API（`ResultsObserver`、`HistoryObserver` など）の代わりに書いたところには、置き換え先の API をコメントで残す。最低対応版を上げたときに探して置き換えるため

## 身体データ

- 目標の設定の途中で手で入れた身体データは、端末の中だけに持ち、目標が決まったら捨てる
- ヘルスケアから読んだ身体データと使い始める前の摂取エネルギーも、端末の中では目標が決まった時点で捨て、置き場（SwiftData、UserDefaults）に書かない

## ヘルスケアの読み方

- 許可と読み取りの入口は、NuToriCore の `GoalSetupHealthReader` の1つにする。許可を求める文（`INFOPLIST_KEY_NSHealth…UsageDescription`）は、「[仕様: 土台と体重](https://github.com/gn-t-k/nu-tori/issues/103)」の本文が正本
- 摂取エネルギーは、出どころごとの日の合計のうち一番多いものにし、足し合わせない。同じ食事を2つのアプリが書いていることがあるため。nu-tori 自身の分は除く
- 読めなかった値は「不明」にし、0 にしない

## API

- 生成したクライアントは `internal` で、アプリには `NuToriAPIClient` だけを見せる。経路を足したら、`NuToriAPIClient` にメソッドを足し、状態コードごとの enum にして返す
- ビルド番号のヘッダー（`X-App-Build`）と 426 は、生成したクライアントのミドルウェア（`AppBuildMiddleware`）で扱い、OpenAPI の各操作には載せない。生成したクライアントを通さない要求を足すときも、同じヘッダーを付ける。426 は想定した結果なので Sentry に送らない。仕様の正本は [#223](https://github.com/gn-t-k/nu-tori/issues/223)

## 確かめる

`scripts/check` を通す。Mac で作業するときは、`verify-ios` スキルで動かして確かめられる（merge の条件ではない）。`docs/agents/ios-mac.md` を読む。

- 書いたら、まず `scripts/check ios --lint --fix` で整形と Lint だけを回す（数秒〜20秒ほど。全部は4〜5分）。Swift の決まりのうち機械で見分けられるもの（`.swiftlint.yml` の `custom_rules`）はここで落ちるので、通してから全部を回す
- UI テストは、PR に載せる画面を撮る `pr-screens.yml` のほかは PR では回さず、main への push で CI が回す（`docs/agents/review.md` の「merge のあとに気づくもの」）。確かめたいときは、Mac では `scripts/check ios-ui-test --only <クラス>`、Linux では `gh workflow run ios-ui-test.yml --ref <ブランチ>` で回せる。CI の回が落ちたら、成果物（失敗の要約とスクリーンショット）を `gh api repos/gn-t-k/nu-tori/actions/artifacts/<ID>/zip` で落として読む

- UI テストはサーバーにつながない。API とサインイン済みの状態を差し替える（差し替えの置き場と切り替え方は `docs/agents/languages/swift.md` の「依存の差し替え」）。API とのつなぎは、`NuToriAPI` のテスト（トランスポートの差し替え）とサーバーのテストで確かめる

## 見本の場面

生の画面と、App Store のプレビュー・LP の動画の録画と、PR の本文に載せる画面（`docs/agents/ci.md`）は、UI テストの起動の差し替えに足した見本の場面で撮る（使い道と撮り方は `docs/agents/ios-release.md` の「スクリーンショット」）。

- 見本の場面は `NuToriUITests/ListingScene.swift` に並べる
- 載せる先: `stepWeigh`・`stepPhoto`・`stepGuide` は LP の手順1〜3。`shopAdvice` は App Store の画像。ほかの場面は考え方のページ（#1118）に載せ、どの記事に載せるかは記事を書くときに決める
- アプリの時計は撮る画面の状態の表示（9:41）とそろえ、タイムゾーンは日本に固める。`stepGuide` だけは、知らせを置く見直しの月曜の、体重を量る 7:00 より前の 6:30 にする（水曜だと知らせが上へ流れ、9:41 だと今朝の体重が知らせの下に写る）。`goalProposals` は目標を立てる前を撮るので、見本の人が目標を立てた月曜（1月5日）の 9:41 にする
- 昨日の夜の返事の行の数（`replyLineCount`）は、タイムラインの上の端で吹き出しやカードが半分切れないよう、場面ごとに iPhone 18 Pro Max のシミュレーターで撮り比べて選ぶ（#858）。`textMeal` はどの数でも少し切れるので、見出しが読める数にする。テストでは確かめないので、画面が変わって切れたら選び直す
- 記録は偽の同期サーバーの場面（`UITestLaunchValues.API` の `listingSample` など）に置き、アプリのコードに撮るためだけの道を足さない
- 見本の記録は作り物だけにする。開発者の健康データ（ヘルスケアの書き出しを含む）と、名前のある人の写真は使わない（ADR-0010）。食事の写真は、リポジトリに置いてよい作り物（自分で撮った料理か、使ってよいと許しのあるもの）に限り、出どころを場面のそばに書く
- 値（体重、食べた量、1日の目安、推定消費カロリー）は LP の見本（出し方のページの見本の人、LP の版 a の見本の食事）とそろえ、サーバーの計算で出る値にする（`site/` の見本の JSON は、サーバーのスクリプトが書き出す）。そろえた先を場面のそばに書く

## 配布と実機の確認

- main の `ios/` が変わるたびに、Xcode Cloud がビルドして TestFlight の内部テストに配る。署名とビルド番号は Apple 側に任せ、証明書を GitHub に置かない
- ヘルスケア、カメラ、通知、写真の読み込みに触れた PR を出すとき、実機でだけ回す UI テスト（`*OnDeviceUITests`）を回す・足すとき、Xcode Cloud の設定か `ci_scripts/` を直すとき、アプリのクラッシュを調べるとき、使う人に見える機能を足す PR を出すとき（版の番号の2つ目を上げるか決める）は、`docs/agents/ios-release.md` を読む
