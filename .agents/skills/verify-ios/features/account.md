# サインインとアカウント

初めて開いたユーザーは、説明のひとことと同意のカードを読み、Apple でサインインしてタイムラインに入る。アカウントの画面からサインアウトするとサインインし直しの画面に、アカウントを削除するとサインインの画面に戻る。

## Sub-features

- `account-sign-in` Apple でサインインすると、サインインの画面がタイムラインに置き換わり、戻れない
- `account-sign-in-failed` サインインを取り消すと画面はそのまま、失敗すると理由の1行が出る
- `account-sign-out` アカウントの画面のサインアウトで、サインインし直しの画面に戻る
- `account-delete` アカウントの画面のアカウントを削除で、確かめてからサインインの画面に戻る

## How to get to it (user POV)

- 初めて開く。サインインの画面の「Appleで続ける」（`appleSignInButton`）を押す
- タイムラインの右上のアカウント（`account`）を押し、アカウントの画面の下の「サインアウト」を押す。送り待ちの記録があると、先に「サインアウトしますか？」の確かめが出る
- アカウントの画面のいちばん下の「アカウントを削除」を押し、確かめの「アカウントを削除」を押す

## Driving it with verify-ios

Preconditions:

- なし（場面が、サインインしていない・サインイン済みのアカウントを作る）

- **サインインの画面・サインイン。** `$S/ui-test.sh SignInFirstLaunchUITests`
- **取り消す・失敗する。** `$S/ui-test.sh SignInAppleCancelledUITests SignInAppleFailedUITests`
- **サインアウト。** `$S/ui-test.sh SignOutWithoutPendingWritesUITests`
- **削除。** `$S/ui-test.sh DeleteAccountUITests`
- **手で見るとき。** `$S/launch.sh "$run" signed-out online` でサインインの画面、`$S/launch.sh "$run" signed-in online` で `account` を押してアカウントの画面を開く

## Gotchas

- 本物の Sign in with Apple は通らない。サインインの入口を変えたら、TestFlight の版で確かめる
- サブスクリプション中で自動更新がオンなら、削除の確かめの前に退会の案内のシート（`account-deletion-guide-delete`）が出る。場面の StoreKit の差し替えは自動更新を「分からない」と返すので、UI テストでも手で開く場面でもこのシートは出ない。退会の案内のシートを変えたら、サブスクリプション中で自動更新がオンの実機の TestFlight の版で確かめる
