# サインインとアカウント

初めて開いたユーザーは、同意の文を読み、Apple でサインインしてタイムラインに入る。アカウントの画面からサインアウトするとサインインし直しの画面に、アカウントを削除するとサインインの画面に戻る。アカウントの画面では、ヘルスケア・通知・カメラの許可を確かめ、利用状況を送るかを変えられる。使えなくなった版では、更新を求める画面だけが出る。

## Sub-features

- `account-sign-in` Apple でサインインすると、サインインの画面がタイムラインに置き換わり、戻れない
- `account-sign-in-failed` サインインを取り消すと画面はそのまま、失敗すると理由の1行が出る
- `account-sign-in-again` セッションが切れると、サインインし直しの1行が出る。送り待ちの記録があれば、それも送ると添える
- `account-terms` 規約に同意していないアカウントで開くと、同意のシートが出て、同意するまで閉じられない
- `account-settings` ヘルスケアで読み書きするもの、「食事の通知」と「体重の通知」のスイッチ、通知とカメラの許可、「利用状況を送る」のスイッチ、「プライバシーポリシー」と「問い合わせ」が並ぶ
- `account-rating` 「App Store で評価する」を押すと、App Store の評価を書く画面が開く
- `account-meal-reminders` 食事の通知が初めて届いたあとに開くと、切り方の案内がタイムラインに出る。「食事の通知」をオフにすると、案内が消える
- `account-weight-reminders` 体重の通知も、同じ形で切り方の案内が出て、「体重の通知」をオフにすると消える
- `account-app-lockout` 使えなくなった版では「アップデートしてください」の画面だけが出る。電波が無いときに開き直しても出て、使える版だと分かると消える
- `account-sign-out` アカウントの画面のサインアウトで、サインインし直しの画面に戻る
- `account-delete` アカウントの画面のアカウントを削除で、確かめてからサインインの画面に戻る。削除できなければ、アカウントの画面のまま理由の1行が出る

## How to get to it (user POV)

- 初めて開く。サインインの画面の「Appleで続ける」（`appleSignInButton`）を押す
- 規約の同意のシート（`termsAgreementSheet`）の「同意して続ける」（`agreeToTerms`）を押す
- アカウントの画面の「ヘルスケア」「iPhone の設定を開く」「利用状況を送る」「プライバシーポリシー」「問い合わせ」を押す
- 更新を求める画面（`app-lockout`）の「更新する」を押す
- タイムラインの右上のアカウント（`account`）を押し、アカウントの画面の下の「サインアウト」を押す。送り待ちの記録があると、先に「サインアウトしますか？」の確かめが出る
- アカウントの画面のいちばん下の「アカウントを削除」を押し、確かめの「アカウントを削除」を押す

## Driving it with verify-ios

Preconditions:

- なし（場面が、サインインしていない・サインイン済みのアカウントを作る）

- **サインインの画面・サインイン。** `$S/ui-test.sh SignInFirstLaunchUITests`
- **取り消す・失敗する。** `$S/ui-test.sh SignInAppleCancelledUITests SignInAppleFailedUITests SignInOfflineUITests`
- **サインインし直しの画面の文。** `$S/ui-test.sh SignInAgainUITests SignInAgainWithPendingWritesUITests`
- **規約の同意。** UI テストは無い。偽の同期サーバーでは出ないので、手元のサーバーにつないで開く（`../SKILL.md` の「手元のサーバーにつないで動かす」）
- **アカウントの画面とヘルスケアの行。** `$S/ui-test.sh OpenAccountFromTimelineUITests`
- **利用状況を送る。** UI テストは無い。`$S/launch.sh "$run" signed-in online` で開いてアカウントの画面でオフにする。「完了」で閉じて `account` からもう一度開いても、オフのまま
- **食事と体重の通知を切る。** `$S/ui-test.sh TurnOffMealRemindersFromGuideUITests TurnOffWeightRemindersFromGuideUITests`。通知そのものは場面では届かない。届くこと・食事の通知を押すと入力欄が開くこと・体重の通知を押すとタイムラインの体重の知らせへ動くこと・長押しの「食事の通知をオフにする」「体重の通知をオフにする」は、実機の TestFlight の版で確かめる
- **許可の行。** UI テストは無い。`$S/launch.sh "$run" signed-in online` で開いて `account` を押すと、`notification-permission` と `camera-access` に今の許可が出る。「iPhone の設定を開く」を押すと設定アプリに移る
- **App Store で評価する。** 行があることは `$S/ui-test.sh ShowAppStoreRatingGuideOnMondayTimelineUITests`。開く先は実機の TestFlight の版で確かめる
- **使えなくなった版。** `$S/ui-test.sh AppBuildUnsupportedUITests AppLockoutRememberedOfflineUITests AppLockoutLiftedUITests`
- **サインアウト。** `$S/ui-test.sh SignOutWithoutPendingWritesUITests`
- **送り待ちがあるときのサインアウト。** UI テストは無い。`$S/launch.sh "$run" signed-in previous-day-push-offline` で開き、`composer-weight` で体重を記録する。`account` →「サインアウト」を押すと「サインアウトしますか？」が出て、確かめの「サインアウト」を押すと、「まだ送っていない記録も送ります。」の付いたサインインし直しの画面（`signIn`）になる
- **削除。** `$S/ui-test.sh DeleteAccountUITests`。できなかったときは `$S/ui-test.sh DeleteAccountOfflineUITests DeleteAccountRateLimitedUITests`
- **手で見るとき。** `$S/launch.sh "$run" signed-out online` でサインインの画面、`$S/launch.sh "$run" signed-in online` で `account` を押してアカウントの画面を開く

## Gotchas

- 本物の Sign in with Apple は通らない。サインインの入口を変えたら、TestFlight の版で確かめる
- サブスクリプション中で自動更新がオンなら、削除の確かめの前に退会の案内のシート（`account-deletion-guide-delete`）が出る。場面の StoreKit の差し替えは自動更新を「分からない」と返すので、UI テストでも手で開く場面でもこのシートは出ない。退会の案内のシートを変えたら、サブスクリプション中で自動更新がオンの実機の TestFlight の版で確かめる
