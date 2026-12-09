# つないだ iPhone の XCUITest で課金を回せるか

調査日: 2026-11-29
対象: `docs/research/device-ui-test.md` で確かめていなかった課金（サブスクリプションの購入と復元）を、Mac につないだ iPhone の XCUITest で回せるか（#1159）。決定はしない。

> **確認の方法と限界**
> - 開発者の Mac（Xcode の iOS 27.2 の SDK）と、ケーブルでつないだ開発者の iPhone 17 で、デバッグビルドに**試しの起動の値**（StoreKit だけ本物にし、API・サインイン・ヘルスケア・写真は偽物のまま）を足して、**実際に XCUITest を回して**確かめた。試しの変更はコミットしていない。回して確かめたことは「回して確認」と書く。開発者の iPhone で回すことは、開発者に聞いてから行った（#1157 で、本物の境目を通すテストはテスト用の iPhone で回すと決めたため）
> - 購入のシートは出したが、**承認していない**（下の理由で、XCUITest からは承認できない）。サンドボックスの購入は1件も起きていない
> - XCUITest の API は、Xcode に同梱のヘッダー（`XCUIAutomation.framework/Headers`）を読んだ。「ヘッダーで確認」と書く
> - Apple の文書・WWDC・フォーラムの Apple の人の答えは、「本文で確認」と書き、出典に URL を置く。developer.apple.com の本文は JSON の版（`/tutorials/data/documentation/*.json`）で読んだ
> - 回していない・読んでいないことから推し量ったものは「見込み」と書く。StoreKit Testing（`.storekit` の設定ファイル）を UI テストで回すことは**試していない**

## 結論の要約

- **サンドボックスの購入は、XCUITest だけでは買い終えられない**（回して確認）。課金画面の `SubscriptionStoreView` の買うボタンは XCUITest で押せ、システムの購入のシート（「アプリ内購入」「テスト用に限ります。この購入を確認しても請求は発生しません。」）が出た。ただし、
  - シートの承認は「サイドボタンで承認」（Face ID の機種で、横のボタンを2回押す）で、XCUITest が押せる本体のボタンは、ホーム・音量の上下・アクションボタン・カメラコントロールだけ（ヘッダーで確認。`XCUIDeviceButton`）。横のボタンは無い
  - シートの要素は、アプリ（`XCUIApplication()`）にも SpringBoard にも出ず、`com.apple.ios.StoreKitUIService` などの名前で開いても「動いていない」と返った（回して確認）。閉じる（×）も押せない見込み
  - Apple の人も、購入のシートは別のプロセスにあり、テストのアプリの `XCUIApplication` からは見えないと答えている（本文で確認【F1】）
- **買い終えたあとのアプリの振る舞い**（取引をサーバーに知らせる、サブスクリプション中になる、入力欄が戻る）は、今の UI テスト（StoreKit の口の偽物と偽の同期サーバー）と、サーバーのテストで確かめてある。実機の XCUITest で足せるのは、**課金画面に本物の商品と値段が出ること**と、**買うボタンでシステムの購入のシートが出ること**まで（回して確認）
- **開発用のサーバーは、端末が知らせるサンドボックスの取引を受け付ける**（コードで確認）。受け付けるのは環境が `Production` と `Sandbox` の取引だけで、`Xcode` と `LocalTesting` は `environment_unsupported` で断る（`server/src/subscription/domain/read-app-store-subscription-transaction.ts`）
- **App Store Server Notifications のサンドボックスは、開発用のサーバーには届かない**。サンドボックスの通知の URL（`subscriptionStatusUrlForSandbox`）は本番のサーバーを指す（`docs/agents/ios-release.md` の「出すビルドを確かめる」）。審査と TestFlight がサンドボックスで買うため（`docs/research/app-store-subscription.md` の問い5）。開発用のビルドでサンドボックスで買うと、通知は本番のサーバーに届き、購入者のトークンも元の取引の ID も本番のアカウントに結びつかなければ、書かずに 200 を返す（`route-app-store-server-notification.ts`。コードで確認）
- **StoreKit Testing（`.storekit`）は、サーバーとつながる確かめには使えない**。取引は App Store でなく Xcode が署名し（本文で確認【A1】）、環境が `Xcode` になるので、開発用のサーバーも本番のサーバーも断る。使えるのは、偽の同期サーバーにつないだ UI テストで、本物の `SubscriptionStoreView` と StoreKit の取引の流れを通すところまで。その場合も、UI テストで `.storekit` がアプリに効くか（とくに `xcodebuild test-without-building`）は、Apple の文書に書かれておらず、コマンドラインで効かない既知の不具合の報告がある（下の「StoreKit Testing と比べる」）
- 確かめたいこと（実機の確認の「課金」）に合うのは、**どちらの道でもなく、今のまま人が確かめる道**になる見込み。理由は下の「確かめたいことに合うか」

## 実機で回した手順と結果

1. デバッグビルドに試しの起動の値（`UI_TEST_REAL_STOREKIT`）を足し、`UITestLaunch.runtime()` の StoreKit の口を `StoreKitSubscriptionStore` に、`RootView` の課金画面の買うところを `SubscriptionStoreView`（`PaywallStorefront.storeKit`）にした。API は偽の同期サーバーの場面 `subscription-expired`（昨日で無料体験が終わった）
2. `xcodebuild build-for-testing`（`-allowProvisioningUpdates`、実機の行き先）と `test-without-building` で、試しのテストを1本回した（手順は `docs/research/device-ui-test.md` の「実機で回した手順と結果」と同じ）
3. 1回目: 開いた直後のタイムラインに、切れのチップ（`composer-subscription-chip`）が無く、入力欄の「撮る」「写真」が使える状態だった（回して確認）。アプリが開いたときに、端末のサンドボックスのアカウントに残っていた取引（`Transaction.unfinished` か `Transaction.updates` か `Transaction.currentEntitlements`）を偽の同期サーバーに知らせ、偽の同期サーバーは**どの取引も結びつけてサブスクリプション中にする**（`FakeSyncServer.linkSubscriptionTransaction`）ため（コードからの見込み。どの取引だったかは読んでいない）。**本物の StoreKit で回すテストは、始める前に端末のサンドボックスのアカウントの購入履歴を消す**必要がある（端末の「設定 > デベロッパ > サンドボックスの Apple アカウント > 管理」で「購入履歴を消去」。本文で確認【A3】）
4. 2回目: アカウントの画面の「サブスクリプション」の行から課金画面を開いた。`SubscriptionStoreView` に月額 ¥980 の買うボタン（identifier `Subscription Store View Button`）が出て、XCUITest で押せた（回して確認）
5. 押すと、システムの購入のシートが出た（画面全体のスクリーンショット `XCUIScreen.main.screenshot()` で確認。シートには端末のサンドボックスのアカウントの名前が出るので、スクリーンショットはリポジトリに置かない）。承認は「サイドボタンで承認」
6. 押したあとの要素の木: アプリの木は課金画面のまま、SpringBoard の木にシートの要素は無かった。`XCUIApplication(bundleIdentifier:)` で `com.apple.ios.StoreKitUIService`・`com.apple.StoreKitUIService`・`com.apple.AuthKitUIService` を開くと、どれも `state` が `notRunning`（1）だった（回して確認）
7. テストが終わってアプリが閉じると、シートも閉じ、購入は起きなかった
8. 時間: 端末の準備を含めて1回 40 秒ほど。テスト本体は 38〜40 秒（待ちの `sleep` が大半）

## 問いごとの答え

### 購入のシートを XCUITest で押せるか。パスワードや Face ID を求められるか

- 買うボタンまでは押せる。シートは押せない（上の手順。回して確認）
- この端末（Face ID の機種、サンドボックスのアカウントでサインイン済み）では、パスワードではなく、横のボタンの2回押しで承認する形だった（回して確認）。Face ID の機種では横のボタンの2回押しのあとに Face ID が続く見込み。Apple の文書は「端末で購入のシートを認証する」とだけ書き、方式は書いていない（本文で確認【A4】）
- サンドボックスで認証を飛ばす設定は、Apple の文書に見つからなかった（本文を探したが記述なし）。端末のサンドボックスのアカウントの設定で変えられるのは、更新の速さ・割り込まれる購入・購入履歴の消去・Ask to Buy などで、認証は無い（本文で確認【A3】）

### 開発用のサーバーが、サンドボックスの購入と App Store Server Notifications のサンドボックスを受け付けるか

- 端末が知らせるサンドボックスの取引（`POST /v1/subscription-transactions`）: 受け付ける。開発用も本番も `APPLE_BUNDLE_ID` は `app.nu-tori`（`server/wrangler.jsonc`）で、署名は Apple の根の証明書で確かめる。#686 で、デバッグビルド（開発用のサーバー）とサンドボックスのアカウントで、買う・切れ・買い直しを人が確かめてある
- サンドボックスの通知: 開発用のサーバーには届かない。App Store Connect に置ける通知の URL は本番とサンドボックスの1つずつで、サンドボックスの URL は本番のサーバーを指す（上の要約）。開発用のビルドで買ったサンドボックスの取引の更新・解約は、開発用のサーバーには通知で届かず、端末が `Transaction.updates` で受けて知らせたときだけ届く（コードからの見込み。`SubscriptionPurchases.watchTransactionUpdates`）
- サンドボックスの更新は速く、既定で1か月が5分、最初の購入のあと12回まで更新する（本文で確認【A3】【A5】）

### StoreKit Testing と比べる

| | サンドボックス（実機） | StoreKit Testing（`.storekit`） |
| --- | --- | --- |
| 取引の署名 | App Store（本文で確認【A1】） | Xcode（本文で確認【A1】） |
| サーバーが受け付けるか | 受け付ける（コードで確認） | 断る（`environment_unsupported`。コードで確認） |
| XCUITest で買い終えられるか | 買い終えられない（回して確認） | 設定ファイルで「システムのダイアログ」を切ると、ダイアログの既定の選択が自動で選ばれる（本文で確認【W3】）ので、買い終えられる見込み |
| UI テストで設定がアプリに効くか | 要らない | 文書に書かれていない。scheme の Run の設定だけが文書にある（本文で確認【A2】）。UI テストのランナーから `SKTestSession` を使っても効かなかったという報告があり、Apple の人は再現の資料を求めただけ（【F2】）。`xcodebuild test` と `test-without-building` で設定がシミュレーターに渡らない不具合を、Apple の人が既知の不具合と認め、Xcode 26.6 で直したと答えたが、26.6 でも起きるという報告が続いている（【F3】） |
| 実機で動くか | 動く | 動く（本文で確認【W1】【A1】）。実機の UI テストで効くかは見つからなかった |
| 確かめられること | 本物の商品・値段、購入のシートが出ること。人が承認すれば、取引がサーバーまで届くこと | 本物の `SubscriptionStoreView` から StoreKit の取引の流れ（`Product.PurchaseResult`、`Transaction.updates`、終える）を、偽の同期サーバーにつないで通すこと |

## 確かめたいことに合うか

実機の確認の「課金」で確かめたいのは、Apple の部品とのつなぎ目（`docs/agents/ios-release.md` の「出すビルドを確かめる」）、つまり本物の App Store で買った取引が、署名を確かめられてサーバーに届き、アカウントがサブスクリプション中になること。

- サンドボックスの XCUITest は、承認の手前で止まるので、このつなぎ目に届かない。テストの途中で人が横のボタンを押す形（XCUITest が待つ）なら届くが、それは人が確かめるのと変わらない
- StoreKit Testing は、取引を Xcode が署名するので、サーバーが断る。つなぎ目のうち、サーバーまでの区間を確かめられない。端末の中の流れ（`SubscriptionStoreView` の結果を口の形にして知らせる、終える）だけなら確かめられる見込みだが、UI テストで設定が効くかが未確認で、既知の不具合もある
- 今の UI テスト（StoreKit の口の偽物）とサーバーのテストで、買ったあとのアプリとサーバーの振る舞いは確かめてある。課金は審査に出す前と課金に触れたときにだけ人が確かめる（#686）

このため、実機の XCUITest に課金を足す値打ちは低い見込み。足すとすれば、テスト用の iPhone（#1157）で、課金画面に本物の商品が出て、買うボタンで購入のシートが出るまでを見る1本（購入履歴を消してから回す）。

## 出典

- このリポジトリ: `ios/NuTori/Subscription/StoreKitSubscriptionStore.swift`、`ios/NuTori/Subscription/PaywallStorefront.swift`、`ios/NuTori/App/RootView.swift`、`ios/NuTori/UITesting/UITestLaunch.swift`、`ios/NuToriCore/Sources/NuToriAPI/FakeSyncServer+Subscription.swift`、`server/src/http/subscription-routes/subscription-routes.ts`、`server/src/http/app-store-server-notification-routes/app-store-server-notification-routes.ts`、`server/src/subscription/d1/route-app-store-server-notification.ts`、`server/src/subscription/domain/read-app-store-subscription-transaction.ts`、`server/wrangler.jsonc`
- Xcode に同梱のヘッダー: `Platforms/iPhoneOS.platform/Developer/Library/Frameworks/XCUIAutomation.framework/Headers/XCUIDeviceButton.h`、`XCUIDevice.h`
- 前の調査: `docs/research/device-ui-test.md`、`docs/research/app-store-subscription.md`
- A1: Testing at all stages of development with Xcode and the sandbox — https://developer.apple.com/documentation/storekit/testing-at-all-stages-of-development-with-xcode-and-the-sandbox （表の「Provides receipts and JSON Web Signature (JWS) transactions signed by the App Store」が StoreKit Testing in Xcode では「No (signed by Xcode)」。「You can test your app in Simulator or on real devices.」）
- A2: Setting up StoreKit Testing in Xcode — https://developer.apple.com/documentation/xcode/setting-up-storekit-testing-in-xcode （「In the scheme editor, select the Run action. Click the Options tab. For the StoreKit Configuration option, select a configuration file and click Close.」「Receipts you produce in the test environment aren't signed by the App Store and aren't valid for apps in production.」）
- A3: Testing in-app purchases with sandbox — https://developer.apple.com/documentation/storekit/testing-in-app-purchases-with-sandbox （「In iOS and iPadOS, the sandbox account appears in Settings > Developer after the first time you use the device to attempt a purchase in a development-signed app.」更新の速さの変更・割り込まれる購入・購入履歴の消去）
- A4: Testing an interrupted purchase — https://developer.apple.com/documentation/storekit/testing-an-interrupted-purchase （「On the device, authenticate the payment sheet.」）
- A5: Manage Sandbox Apple Account settings — https://developer.apple.com/help/app-store-connect/test-in-app-purchases/manage-sandbox-apple-account-settings/ （「By default, accounts are set to a speed equalization of 1 month = 5 minutes.」）
- W1: WWDC20「Introducing StoreKit Testing in Xcode」— https://developer.apple.com/videos/play/wwdc2020/10659/ （「StoreKitTest works with XCTest for extending unit and UI test coverage to your in-app purchases.」）
- W3: WWDC24「What's new in StoreKit and In-App Purchase」— https://developer.apple.com/videos/play/wwdc2024/10061/ （「Disabling system dialogs will automatically choose the default option whenever a dialog would be presented, such as during an in-app purchase. This is especially useful if you're performing UI automation tests」）
- F1: Apple Developer Forums「UI test can't find purchase button」の Apple Developer Tools Engineer の答え（2022-06）— https://developer.apple.com/forums/thread/701908 （「The in-app purchase drawer lives inside the app context of a separate process, outside the context of the app you are developing.」）
- F2: Apple Developer Forums（UI テストで `SKTestSession` が効かない報告）— https://developer.apple.com/forums/thread/660414
- F3: Apple Developer Forums（`xcodebuild test` で StoreKit の設定が渡らない。FB22237318）— https://developer.apple.com/forums/thread/826971

## 続き

- 本物の境目を通すテストの起動の値と、実機でだけ回す最初の1本: #1158。課金の1本を足すかは、この結果を見て #1158 の中で決める
