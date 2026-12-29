# サブスクリプションの課金画面

無料体験が終わったユーザーは、入力欄のチップから課金画面を開き、購入者のトークンを受け取ってから出る買うところで月額か年額を買うと、撮って記録できる入力欄に戻る。課金画面の「購入を復元」で復元できれば課金画面が閉じ、できなければ理由が画面の上の1行に出る。

## Sub-features

- `subscription-paywall-waits-for-token` 購入者のトークンを受け取るまでは、宣伝の部分の下に読み込み中を出し、買うところを作らない。受け取れなければ、始められない理由の1行を出し、買うところは出さない
- `subscription-purchase` 買うと課金画面が閉じ、入力欄の「食事を追加」が押せるようになり、チップと切れの知らせが消える
- `subscription-restore` 「購入を復元」で復元できなかった理由の1行が、開いた直後の位置で見える

## How to get to it (user POV)

- サブスクリプション切れのあいだのタイムラインで、入力欄の上のチップ（`composer-subscription-chip`）を押す
- タイムラインの右上のアカウント（`account`）を押し、アカウントの画面の「サブスクリプション」（`subscription-row`）を押す
- 無料体験の終わりが近い日と最後の日のタイムラインの知らせの「サブスクリプションを見る」（`subscription-notice-open-paywall`）を押す
- 食事の画面の、サブスクリプションを待っている推定の行の「サブスクリプションを見る」（`meal-open-paywall`）を押す。UI テストは無く、この行を出す偽の同期サーバーの場面も無い

## Driving it with verify-ios

Preconditions:

- なし（場面が、無料体験の終わったアカウントを作る）

- **トークンを待つ。** `$S/ui-test.sh PaywallWaitsForAppAccountTokenUITests`
- **買う。** `$S/ui-test.sh SubscribeFromComposerChipAfterFreeTrialUITests`
- **購入を復元。** `$S/ui-test.sh RestoreFromPaywallWithoutPurchaseUITests`
- **アカウントの画面から開く。** UI テストは無い。`$S/launch.sh "$run" signed-in subscription-expired` で開き、`account` → `subscription-row` を押す。課金画面が開く（`online` の場面には、この行が出ない）
- **最後の日の知らせから開く。** UI テストは無い。同じ場面で、「無料体験は今日まで」の知らせの `subscription-notice-open-paywall` を押す。課金画面が開く
- **終わりが近い日の知らせから開く。** UI テストは無い。`../SKILL.md` の「手元のサーバーにつないで動かす」の新しいアカウントで、`launch-local-server.sh` に `UI_TEST_NOW=<最後の日の2日前>T09:00` を足して開く（最後の日は、使い始めの日を1日目として30日目）。「無料体験はあと 3 日」の知らせの `subscription-notice-open-paywall` を押すと、課金画面が開く。`subscription-expired` の場面にも同じ知らせが出るが、ボタンが画面の上の帯に隠れて押せない
- **手で見るとき。** `$S/launch.sh "$run" signed-in subscription-expired` で `composer-subscription-chip` を押す。`subscription-expired-token-pending` にすると、約60秒はトークンを待つ画面のままで、そのあと受け取れなかったときの1行（`paywall-message`）に替わる

## Gotchas

- UI テストと手で開く場面では、StoreKit の `SubscriptionStoreView` を出さず、月額を買うボタン（`paywall-purchase`）だけの買うところを出す。年額は買えず、「購入を復元」はいつも復元できない。`SubscriptionStoreView` での本物の購入と、取引に購入者のトークンが付くかは、実機のデバッグビルド（開発用のサーバー）と Sandbox のテスト用アカウントで買い、開発用のサーバーのログの `POST /v1/subscription-transactions` の `hasAppAccountToken` で見る（`docs/agents/read-cloudflare.md`）
- Sandbox の App Store の通知は本番のサーバーに届く。開発用のサーバーが出したトークンの購入は、本番ではどのアカウントにも結びつかない（本番のサーバーの通知のログの `notificationResult` が `unrouted` になる）ので、通知だけで結びつくことは実機では見られない
