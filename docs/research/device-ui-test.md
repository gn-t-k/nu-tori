# 実機の確認を、Mac につないだ iPhone の XCUITest でどこまで回せるか

調査日: 2026-11-29
対象: `docs/agents/ios-release.md` の「実機の確認」（今は人が行う）の一部を、エージェントが回せるようにする道のうち、B「Mac につないだ iPhone で XCUITest を回す」。比べるもう1つの道 A「iPhone ミラーリングを computer use で操作する」は、Claude デスクトップアプリの computer use でしか動かず、この調査のセッション（Mac の上の Claude Code CLI）には道具が無いので試していない。決定はしない。

> **確認の方法と限界**
> - 開発者の Mac（Xcode の iOS 27.2 の SDK）と、ケーブルでつないだ開発者の iPhone 17（ペアリング済み、デベロッパモード）で、**実際にビルドとテストを回して**確かめた。回して確かめたことは「回して確認」と書く。
> - XCUITest の API は、Xcode に同梱のヘッダー（`XCUIAutomation.framework/Headers`）を読んで確かめた。「ヘッダーで確認」と書く。
> - 回していない・読んでいないことから推し量ったものは「見込み」と書く。とくに、ヘルスケアの許可のシート、写真を選ぶ標準の画面、StoreKit のサンドボックスの購入のシートを XCUITest で押せるかは、**回していない**。開発者の iPhone では、ヘルスケアの実データを読み書きし、写真のライブラリを写すことになるため、試す前に下の「前提」を決める必要があった。
> - 実機で回したのは、今の UI テスト（起動の値で境目を差し替えたもの）だけ。本物のヘルスケア・通知・カメラ・写真・StoreKit を通すテストは、まだ無い。
> - 前の調査 `docs/research/agent-ios-verification.md`（2026-09-24、Linux で文書だけを読んだもの）は「実機は XCTest を回すところまでは自動にできる」と書いていた。この調査はそれを実機で確かめ、項目ごとに分けたもの。

## 結論の要約

- **今の UI テストは、手を加えずに実機で通る**（回して確認）。`xcodebuild build-for-testing` を実機の行き先で回すと、自動のプロビジョニング（`-allowProvisioningUpdates`、チーム `M962QB54YW`）で署名が通り、`test-without-building` で `RecordWeightFromComposerUITests` が通った。テスト本体は 13.7 秒。
- ただし**今の UI テストは、実機でも境目を偽物に差し替えて動く**ので、実機で回しても「実機の確認」の項目は何も確かめられない。差し替えは `UITestLaunch.runtime()`（`ios/NuTori/UITesting/UITestLaunch.swift`）の1か所に集まっていて、ヘルスケア（`UITestHealthStore`）、通知（`UITestReminderCenter`）、StoreKit（`UITestSubscriptionStore`）、写真を選ぶ画面（`UI_TEST_PICKED_PHOTOS`）を置き換える。実機の確認に使うには、**サインインと API は差し替えたまま、端末の境目だけを本物にする起動の値**を足す必要がある。
- 項目ごとの見込み（下の「項目ごと」）:
  - **自動にできる見込みが高い**: 通知の許可と、置いた通知の有無。ヘルスケアの許可（`resetAuthorizationStatus(for: .health)` がある）と、nu-tori が書いた体重・食品の組がヘルスケアにあること（ヘルスケアアプリを XCUITest で開いて読む）
  - **自動にできるが値打ちが低い・前提が要る**: カメラ（シャッターと「写真を使用」は押せる見込みだが、写るのは机の上で、写真が証拠に残る）、写真を選ぶ画面（ライブラリが写る）、ほかのアプリの体重で通知が取り消されること（ヘルスケアアプリの入力画面を操作する。iOS の版で壊れやすい）
  - **自動にできない**: MacroFactor で入れたときの振る舞い（ほかの会社のアプリで、ログインが要る）、Sign in with Apple（Face ID かパスワード）、時刻が来て通知が届くこと（待つ時間）
  - **確かめていない**: StoreKit のサンドボックスの購入のシートを押せるか、開発用のサーバーがサンドボックスの購入を受け付けるか
- **いちばん大きな前提は端末**。つないだ iPhone は開発者が普段使う端末で、本番の nu-tori（TestFlight か App Store の版）が入っていた。同じ Bundle ID（`app.nu-tori`）のデバッグビルドで上書きすると、本番の版のヘルスケアと通知の許可を引き継ぎ、**開発者自身のヘルスケアのデータを読み書きできる状態**になる。テストの画面とログに健康データが写り（公開リポジトリには置けない。ADR-0010）、テストの体重がヘルスケアに残る。本物の境目を通すテストは、**テスト用の端末**（開発者の健康データも写真も無い iPhone）で回すのが前提になる見込み。
- MobileBuildMCP の実機の機能（`device` のワークフロー。既定でオフ）は使わなくてよい。できることはビルド・入れる・開く・テストまでで（前の調査の「XcodeBuildMCP」の行）、`xcodebuild` を直接呼べば足りた。UI の道具（タップ、画面の読み取り）はシミュレーターだけなので、実機で使えるのはテストの回し方だけ。

## 実機で回した手順と結果

1. `xcrun devicectl list devices` で、iPhone 17（`physical`、`connected`、ケーブル）を見つけた。`devicectl device info apps --bundle-id app.nu-tori` で、本番の版（1.2.1、ビルド 180）が入っていることを読んだ。上書きしてよいかを開発者に聞いてから進めた
2. 署名つきで組む（入れない）。worktree の中の別の DerivedData に置いた（`scripts/check` とシミュレーターの置き場とぶつけないため）

   ```bash
   cd ios
   xcodebuild build-for-testing -project NuTori.xcodeproj -scheme NuTori \
     -destination 'id=<端末の UDID>' -derivedDataPath .build/DerivedData-device \
     -allowProvisioningUpdates
   ```

   `** TEST BUILD SUCCEEDED **`。アプリ（`app.nu-tori`）と UI テストの受け手（`app.nu-tori.ui-tests`）のプロビジョニングは自動の署名で作られた（回して確認）
3. 1本を回す

   ```bash
   xcodebuild test-without-building \
     -xctestrun .build/DerivedData-device/Build/Products/NuTori_iphoneos27.2-arm64.xctestrun \
     -destination 'id=<端末の UDID>' \
     -only-testing:NuToriUITests/RecordWeightFromComposerUITests
   ```

   - 端末がロックされていると、`Unlock iPhone (198) to Continue` を出して待つ（失敗にはならず、外すと進む）。この回はロックの解除を待った約4分を含めて 253 秒、テスト本体は 13.7 秒で通った
   - 2回目（ロックを外したまま、`RecordWeightFromComposerUITests` と `RecordWeightWhenHealthDeniedUITests` の2本）は、端末の準備を含めて 26 秒で通った。テスト本体は 11.9 秒と 10.2 秒
4. 入ったアプリはデバッグビルドのまま残る。本番の版に戻すには、開発者が TestFlight か App Store から入れ直す

## 端末の境目ごとの今の差し替え

UI テストの起動（`UITestLaunch.current` があるとき）は、本番の配線（`AppRuntime.live()`）と次の部品だけが違う（`ios/NuTori/App/AppRuntime.swift` の `Parts`）。

| 境目 | 本番 | UI テスト | 実機で本物にすると |
| --- | --- | --- | --- |
| API | `NuToriAPIClient`（開発用か本番のサーバー） | `FakeSyncServer`、または手元のサーバー（`UI_TEST_SERVER_URL`） | 差し替えたままでよい。手元のサーバーにつなぐ道は、Mac と iPhone が同じネットワークにあれば実機でも使える見込み |
| サインイン | Keychain と Sign in with Apple | `InMemorySessionKeychain`、`UI_TEST_APPLE_SIGN_IN` | 差し替えたままにする。本物は Face ID かパスワードが要る |
| ヘルスケア | `HealthKitHealthStore` | `UITestHealthStore` | 端末のヘルスケアを読み書きする |
| 通知 | `UserNotificationReminderCenter` | `UITestReminderCenter`（置かない） | 端末に通知を置く |
| StoreKit | `StoreKitSubscriptionStore` | `UITestSubscriptionStore` | サンドボックスの App Store につながる |
| 写真を選ぶ画面 | 標準の画面 | `UI_TEST_PICKED_PHOTOS`（作った色の画像） | 端末のライブラリが出る |
| カメラ | `UIImagePickerController`（`.camera`） | シミュレーターに無いので通さない | 本物のカメラが写す |

## 項目ごと

### ヘルスケア

- 許可: `XCUIApplication.resetAuthorizationStatus(for: .health)` がある（ヘッダーで確認。`XCUIProtectedResourceHealth`、iOS 14 から）。許可を消してからアプリを開けば、毎回まだ求めていない状態から始められる。許可のシートを XCUITest で押せるかは**回していない**。許可を消すと、同じ Bundle ID の本番の版の許可も消える（同じアプリとして扱われる見込み）
- 書いた体重と食品の組: アプリが書いたものは、XCUITest でヘルスケアアプリ（`XCUIApplication(bundleIdentifier: "com.apple.Health")`）を開いて読む見込み。テストの受け手からヘルスケアを直接読む道は、受け手に HealthKit の資格を足すことになり、勧めない
- ほかのアプリの当日の体重で通知が取り消されること: ヘルスケアアプリの「データを追加」の画面を XCUITest で操作して体重を入れ、nu-tori を開いて体重のボタンが目立たないことを見る道がある。バックグラウンド配信で起こされるかは、アプリを閉じた状態で入れる必要があり、テストの受け手は nu-tori を終わらせてからヘルスケアアプリを操作できる見込み。ヘルスケアアプリの画面は iOS の版で変わるので壊れやすい
- MacroFactor で入れたとき: 自動にしない。ほかの会社のアプリで、アカウントと有料の購読が要る
- 「実機で確かめるまで見込みのもの」（#27 の追記）: 項目ごとに、上のどの道に当たるかを分ける必要がある（続きの Issue）
- **前提**: 開発者の iPhone では、ヘルスケアの実データが画面とログに写り、テストの体重が実データに混ざる。テスト用の端末が要る見込み

### 通知

- 許可: 通知は `XCUIProtectedResource` に無く（ヘッダーで確認）、許可をテストから消せない。許可のダイアログは SpringBoard のアラートなので、`addUIInterruptionMonitor` か `XCUIApplication(bundleIdentifier: "com.apple.springboard")` で押せる見込み。いちど決めると、アプリを消すまで出ない
- 記録忘れの通知が置かれる・取り消される: 本物の `UNUserNotificationCenter` を使えば置かれる。置いた通知の有無をアプリの画面に出す道は無いので、届いた通知を通知センターで読む（SpringBoard を操作する）か、デバッグビルドだけの読み口を足すか、を決める必要がある
- 届くこと・押して開くこと: 通知はいつもの時刻に合わせて置くので、テストでは待てない。デバッグビルドだけ、近い時刻に置く起動の値を足せば、届いた通知を押して着き先を確かめる道がある見込み

### カメラ

- 許可: `resetAuthorizationStatus(for: .camera)` がある（ヘッダーで確認）
- 撮る: 標準のカメラ（`UIImagePickerController`）のシャッターと「写真を使用」は押せる見込み（回していない）。写るのは端末の前にあるもので、食事として推定させる値打ちは低い。写った写真が xcresult に残るので、置き場に気をつける

### 写真

- 許可: `resetAuthorizationStatus(for: .photos)` がある（ヘッダーで確認）。ただし nu-tori は PhotosPicker（`PhotosUI`）で選び、`NSPhotoLibraryUsageDescription` を持たない（ライブラリの許可を求めない）ので、許可の項目は要らない（コードで確認）
- 選ぶ: 標準の画面に端末のライブラリが出る。押せるかは回していない。開発者の写真が写るので、テスト用の端末に作り物の写真を置く前提になる見込み

### 課金

- デバッグビルドを実機に入れると、StoreKit はサンドボックスにつながる見込み（リポジトリに `.storekit` の設定ファイルは無く、scheme も指していない）。端末の設定のサンドボックスのアカウントで買う
- 購入のシートを XCUITest で押せるか、パスワードや Face ID を求められるかは**確かめていない**
- 開発用のサーバーがサンドボックスの購入（App Store Server Notifications のサンドボックス）を受け付けるかは、この調査では読んでいない

## A（iPhone ミラーリング＋computer use）と比べる材料

試していない。B を回して分かったことから、比べるときに見るところだけを書く。

- B は、XCUITest が画面の要素を名前（accessibility identifier）で押し、合否が xcresult に残る。A は画面の絵を見て押すので、合否を人が読む形になる見込み
- B は、ヘルスケアの許可のような端末の外の画面（SpringBoard、ヘルスケアアプリ）も、要素が取れれば押せる。取れない画面（回していないものがある）は、A なら絵を見て押せる見込み
- どちらも、開発者の端末で回せば開発者の健康データと写真が画面に出る。A はミラーリングの画面をそのまま見るので、写したスクリーンショットを残すかどうかを同じように決める必要がある
- B は Mac にケーブルか同じネットワークでつなぎ、ロックを外しておく必要がある。A は iPhone ミラーリングの決まりで、iPhone がロックされている必要がある（ミラーリング中は iPhone の画面が使えない）見込み

## 出典

- Xcode に同梱のヘッダー: `Platforms/iPhoneOS.platform/Developer/Library/Frameworks/XCUIAutomation.framework/Headers/XCUIProtectedResource.h`、`XCUIApplication.h`（`resetAuthorizationStatusForResource:`）
- このリポジトリ: `ios/NuTori/App/AppRuntime.swift`、`ios/NuTori/UITesting/UITestLaunch.swift`、`ios/NuTori/Meal/MealCamera.swift`、`.mobilebuildmcp/config.yaml`
- 前の調査: `docs/research/agent-ios-verification.md`

## 続き

- 本物の境目を通すテストを回す端末を決める: #1157
- 端末の境目を本物にする起動の値と、実機でだけ回す最初の1本: #1158（#1157 待ち）
- 課金をつないだ iPhone の XCUITest で回せるか: #1159
