---
name: verify-ios
description: "nu-tori の iPhone アプリ（ios/）を Mac のシミュレーターで動かし、UI テストと、偽の同期サーバーの場面か手元のサーバーにつないで開いたアプリを触って、触れた機能が動くことを証拠つきで確かめる。Mac のセッションで、変えた画面や流れを自分の目で確かめたいときに使う。merge の条件ではない（docs/agents/review.md の「知られている漏れ」）。"
---

# アプリを動かして確かめる

アプリのデバッグビルドをシミュレーターで開き、ユーザーと同じ画面の操作で機能を通し、操作のあとの画面で動いたことを示す。

アプリは既定でサーバーにつながず、UI テストと同じ場面（起動の値）で開く。サーバーの側は `verify-server` で確かめる。API の境目にかかる変更では、API だけを `verify-server` で立てた手元のサーバーにつなぐ（下の「手元のサーバーにつないで動かす」）。

道具はこのフォルダの `scripts/` にある。回のフォルダを取る道具は、引数なしで呼ぶと使い方を言って止まる。下では `S=.agents/skills/verify-ios/scripts` とする（リポジトリの直下から呼ぶ）。macOS でだけ動く。

確かめ方は2つある。地図の機能のファイルが、入口ごとにどちらを使うかを書いている。

1. **UI テストのある流れ**: その UI テストの結果で示す。`ui-test.sh` で該当テストを回す。流れの正本は UI テスト
2. **UI テストの無い入口と、変えた画面を自分の目で見るとき**: `start.sh` で端末を作り、`launch.sh` で場面を選んで開き、MobileBuildMCP で触る

## UI テストで確かめる

```bash
run=$($S/ui-test.sh RecordWeightFromComposerUITests CorrectWeightFromWeightScreenUITests)
```

## 手で動かす

### 起動

```bash
run=$($S/start.sh)
$S/launch.sh "$run" signed-in previous-day            # アカウントと API の場面
$S/launch.sh "$run" signed-in meal-estimation UI_TEST_PICKED_PHOTOS=1   # 起動の値を足す
```

- 端末は回ごとに別でも、DerivedData と xcresult は worktree の中で共有する。同じ worktree で組むもの（`start.sh`、`ui-test.sh`、`scripts/check ios`）は1つずつ回す
- 記録はメモリにだけ置くので、開き直すたびに場面の始めに戻る。機能や入口を替えるときは `launch.sh` で開き直す
- MobileBuildMCP の UI の道具は既定のプロファイルの端末を叩くので、開いたら、この回の端末を名前つきのプロファイルにして選ぶ
  1. `. "$run/run.env"; echo "$UDID"` で端末の ID を読む
  2. `session_set_defaults` に `profile: "verify-ios"`、`createIfNotExists: true`、`simulatorId: <UDID>`、`bundleId: "app.nu-tori"` を渡す。`persist` は付けない（`.mobilebuildmcp/config.yaml` を書き換えない）
- 開いたと言えるのは、`launch.sh` が「開いた」を出し、プロファイルを選んだあとの `wait_for_ui` で場面の最初の画面（サインイン済みなら `timeline`、サインインしていなければ `signIn`）が出たとき

### Doctor

様子がおかしいときは、最初にこれを回す。読むだけで変えない。

```bash
$S/doctor.sh "$run"
```

`ios/` を変えたら、`stop.sh` で消して `start.sh` から作り直す（組み直したアプリで確かめたことを証拠に残すため）。

### 動かし方

起動で選んだプロファイルのまま、MobileBuildMCP の UI の道具で触る。`wait_for_ui`（`identifier` と `predicate: "exists"`）で画面を待ち、`snapshot_ui` で読んで、`tap`・`type_text`・`swipe` で触る。`type_text` は US キーボードの文字しか打てない。押す先は accessibility identifier で探す。料理の名前や返事の文は読み上げと文字の2つの要素に出るので、`textContains` でなく `identifier` で待つ。画面の外の行は要素が作られないので、`snapshot_ui` で見つかるまで上へ送る。

アプリを組む・入れる・開く道具（`build_run_sim`、`install_app_sim`、`launch_app_sim`）は使わない。起動の値が付かずに本物の開発用のサーバーへつなごうとし、サインインの画面で止まる。開くのはいつも `launch.sh`。

### 証拠を撮る

```bash
$S/shot.sh "$run" weight-recorded
```

操作の前と後の両方を撮る。

## 手元のサーバーにつないで動かす

API の境目にかかる変更で、アプリの API だけを `verify-server` で立てた手元のサーバーにつないで入口を通す。通す入口は、書き込み → 帳簿に入る → 端末の置き場を空にして開き直す → 取りに行って画面に戻る、と、取りに行った記録を直して送り返す道。下は回し方と体重の例。ヘルスケア・写真・StoreKit・Apple の資格の確かめは、場面と同じ偽物のまま。

```bash
V=.agents/skills/verify-server/scripts
server=$($V/start.sh)                     # 手元のサーバー（約30秒）。$S/start.sh（アプリを組む）と並べて回せる
$V/device.sh sign-in "$server" app        # Apple を通さずにアカウントとセッションを作る
run=$($S/start.sh)                        # 端末とアプリ（組むのに約3分）
$S/launch-local-server.sh "$run" "$server" app
```

- 開いたら、上の「起動」のとおりプロファイルを選ぶ。新しいアカウントなので、最初に規約への同意のシートが出る。「同意して続ける」（`agreeToTerms`）を押すと `timeline` に入る。このシートは偽の同期サーバーでは出ないので、本物につながった印になる
- 体重の例（触れた記録の種類の入口に置き換える）
  1. 入力欄の「体重を記録」（`composer-weight`）で値を記録し、`weight-row` に出るのを撮る
  2. `$V/device.sh pull "$server" app` で、帳簿に `weight_record` が `version: 1` で入り、ID が端末と同じ書き方（小文字）なのを見る
  3. `launch-local-server.sh` をもう一度回す。置き場はメモリだけなので空から始まり、`wait_for_ui` で `weight-row` がサーバーから戻るのを待って撮る
  4. 戻った記録を直し（`weight-row` → 「直す」→ 値 → 「完了」）、もう一度 `pull` して、同じ ID で `version: 2` になったのを見る。取りに行った記録を送り返す道は、端末の書き方の食い違い（#362 の大文字の ID）が出る道
- 証拠: 撮った画面（`shot.sh`）と、`"$server/evidence/requests.log"` の帳簿の記録
- 推定・読み分け・返事の結果まで見るなら、`verify-server` の「起動」の Anthropic の鍵を渡して立てる
- 片付けは、下の「片付け」に加えて `$V/stop.sh "$server"`

### 時の経過で起きる知らせを確かめる

目標の期限・期限後の維持の知らせ、週の振り返り、無料体験の終わり（サブスクリプション切れの知らせ）は、日がたたないと届かない。手元のサーバーに、過去に使い始めたことにしたアカウント（場面のアカウント）を作り、上と同じ道でそのアカウントのアプリを開いて、待たずに見る（決めたことは #812 の解決コメント）。

```bash
$V/device.sh scenario "$server" deadline goal-deadline-passed   # sign-in の代わり
$S/launch-local-server.sh "$run" "$server" deadline
```

- `goal-deadline-passed`: 期限の知らせと期限後の維持の知らせが届く。間の週の振り返りは、最後の週のカード1枚にまとまり、「ほかに N 週を見直しました。」と出る
  - サインインは今にする。使い始めを目標より前にすると無料体験が終わり、見直しがサブスクリプション切れで見送られる
- `unreviewed-week`: 週の振り返りが届く。食事の記録が無いので見直しは見送りになり、1日の目安の変更の知らせは出ない。変更の知らせは、偽の同期サーバーの場面 `weekly-review`（`features/goal.md`）で見る
- `free-trial-expired`: サブスクリプション切れの知らせが出る。課金画面は、入力欄の上のチップ（`composer-subscription-chip`）を押すと開く

- 期限の確定と週の見直しは、アプリが開いて最初に取りに行く要求（今の時刻）で起きる。先に `device.sh pull` を呼ぶと、そこで起きてしまい、アプリでは届いたあとの状態から始まる
- 場面のアカウントは Asia/Tokyo の日付で作る。`launch.sh` が `TZ=Asia/Tokyo` で開くので、起動の値で `TZ` を替えない（替えると、知らせの日付がずれる）
- 請求の猶予は App Store の知らせで決まるので、この道では作れない

## 地図

索引は `features/README.md`、確かめる手順は機能ごとのファイルにある。

## 証拠

- 証拠は回のフォルダの `evidence/` に残る
- 動いたと言えるのは、ユーザーの経路（画面の操作）で操作し、その結果を操作のあとの画面で読めたとき。押せたことや、シートが閉じたことだけでは足りない。記録が出るタイムラインの行、変わった値、消えたカードまで見る

## 確かめられないとき

次は、このスキルで通せない。

- クラウドのセッション（Linux）ではシミュレーターが無い。UI テストは CI の `ios-ui-test.yml` を手で回せる
- Sign in with Apple、本物のヘルスケア、写真を選ぶ標準の画面、通知、App Store の購入は、起動の値で差し替える。カメラは差し替えておらず、通せない（`features/meal-estimation.md` の Gotchas）。本物の振る舞いは、Sign in with Apple は `features/account.md` のとおり TestFlight の版で、ほかは `docs/agents/ios-release.md` の「実機の確認」で確かめる
- 送り待ちの置き場の移行は、前の版が書いたファイルが要る。`docs/agents/ios-mac.md` の「置き場の移行を実機で確かめる」を開発者に頼む

## 片付け

```bash
$S/stop.sh "$run"
```

消すのはいつも `stop.sh "$run"` で、失敗して作り直すときも、そのたびに回す。MobileBuildMCP は、`session_use_defaults_profile` に `global: true` を渡して既定のプロファイルに戻す。UI テストの回（`ui-test.sh`）は端末を残さないので、片付けは要らない。
