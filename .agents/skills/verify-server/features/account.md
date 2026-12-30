# サインインとアカウントの削除

ユーザーはサインインして使い始め、無料体験中のアカウントになる。アカウントを削除すると、記録がすべて消え、そのセッションでは何も読めなくなる。

## Sub-features

- `account-sign-in` 新しいアカウントを作り、セッションを始める
- `account-free-trial` 作ったばかりのアカウントが無料体験中になる
- `account-expired-trial` 無料体験の終わったアカウントになる（30日より前に使い始めた）
- `account-terms` 規約に同意していなければ同意が要ると答え、同意すると要らなくなる
- `account-usage-data` 利用状況を送るかの設定が届く
- `account-purchase-token` 購入者のトークンを出し、2度目からは同じ値を返す
- `account-subscription-transaction` 買った・復元した取引を、アカウントに結びつける
- `account-delete` アカウントと記録をすべて消し、セッションを使えなくする

## How to get to it (user POV)

- アプリの最初の画面で Sign in with Apple を選ぶ。端末は `POST /v1/sessions` を呼ぶ（手元では Apple を通せないので、確かめのサインインの口 `POST /v1/e2e/sessions` で代える）
- アプリを開く。端末は `GET /v1/terms-agreement` を呼び、同意のシートの「同意して続ける」で `POST /v1/terms-agreements` を呼ぶ
- アカウントの画面の「利用状況を送る」を切り替える。端末は `update_account_settings` を送る
- 課金画面を開く。端末は `POST /v1/app-account-token` を呼ぶ
- 課金画面で買う、「購入を復元」を押す。端末は `POST /v1/subscription-transactions` を呼ぶ
- アカウントの画面の「アカウントを削除」を押す。端末は `DELETE /v1/account` を呼ぶ
- Apple ID の設定で nu-tori の Sign in with Apple をやめる。Apple のサーバー間通知が届き、記録は残ったままセッションが使えなくなる。Apple ID を削除したときの通知では、アカウントと記録がすべて消える（どちらも手元では動かせない）

## Driving it with verify-server

Preconditions:

- 立てたばかりの回（アカウントはこの手順で作る）

- **サインイン。** `$D sign-in "$run" main` を送る。アカウント ID が1行出て、`requests.log` に `POST /v1/e2e/sessions -> 201` が残る
- **無料体験中。** `$D pull "$run" main | jq -c '.[] | select(.kind=="subscription_status") | .record'` を読む。`freeTrial.type` が `available` で、`lastDay` が今日より後
- **無料体験の終わったアカウント。** `$D sign-in "$run" expired --as-of "$(date -u -d '-60 days' +%FT%TZ)"` で作り、同じく `subscription_status` を読む。`freeTrial.lastDay` が今日より前
- **規約の同意。** `$D call "$run" main GET /v1/terms-agreement` を読む。`agreementRequired` が `true`。返った `termsVersion` を `v` として `$D call "$run" main POST /v1/terms-agreements --json "{\"requestId\":\"$($D uuid)\",\"termsVersion\":\"$v\"}"` を送ると `204` で、読み直すと `agreementRequired` が `false`。知らない版を送ると `422`（`terms_version_unknown`）
- **利用状況を送らない。** `$D push "$run" main "[{\"type\":\"update_account_settings\",\"accountSettings\":{\"id\":\"$($D uuid)\",\"sendsUsageData\":false}}]"` を送る。`applied` で、取りに行くと最後の `account_settings` の `sendsUsageData` が `false`
- **購入者のトークン。** `$D call "$run" main POST /v1/app-account-token` を2回送る。どちらも `200` で、`appAccountToken` が同じ
- **取引を結びつける。** 本物の取引は手元で作れないので、断るところだけを通す。`$D call "$run" main POST /v1/subscription-transactions --json "{\"requestId\":\"$($D uuid)\",\"signedTransaction\":\"x\",\"trigger\":\"purchase\"}"` を送る。状態コード `422`（`transaction_unverified`）で、取りに行くと `subscription.type` は `none` のまま
- **削除。** `$D call "$run" main DELETE /v1/account` を送る。状態コード `204`
- **削除のあと。** `$D call "$run" main GET /v1/terms-agreement` を送る。状態コード `401`（セッションが消えた）

## Gotchas

- 無料体験の最後の日は、使い始めた日と課金を入れた日（開発用の `BILLING_STARTED_ON`、`wrangler.jsonc`）の遅いほうから数える。課金を入れた日が30日より前でないと、60日前に使い始めても無料体験が終わらない
