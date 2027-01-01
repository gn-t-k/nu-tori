# Claude や ChatGPT からの接続と記録

ユーザーは Claude や ChatGPT に nu-tori の接続を足し、ブラウザで Apple のアカウントにサインインして、何を許すかを確かめて同意する。同意すると、その AI が nu-tori の MCP の口につながり、チャットで話した食事と体重を記録し、目標を相談して決められる。

## Sub-features

- `plugin-discovery` 許しの無い要求に 401 と公開の情報の場所を返し、そこから認可サーバーが見つかる
- `plugin-consent` 同意のページに、相手の名前と ID、戻る先、許すこと、規約が出る。同意すると相手に戻る
- `plugin-connect` Claude か ChatGPT から nu-tori につなぐ
- `plugin-account-deleted` アカウントを消すと、期限の残ったトークンでもつながらない
- `plugin-record-meal` 読み取り済みの食事を記録する
- `plugin-delete-meal` プラグインで記録した食事を消す
- `plugin-record-weight` 体重を記録し、言い直したら直す
- `plugin-goal` 目標案を出し、使う人が選んだ案を目標に決める
- `plugin-today` 今日の状況を読む。目安があれば、目安との差と、届いていない・目安どおり・超えたのどれかが付く
- `plugin-keeps-app-reports` プラグインを使っても、アプリの食後のひとことと、たまった書き込みの報告が変わらない
- `plugin-closed` `SERVES_PLUGIN` が偽の環境では、プラグインの経路がすべて 404

## How to get to it (user POV)

- Claude か ChatGPT の設定で、`<サーバーの origin>/plugin/mcp` を接続に足す。AI が `/.well-known/*` を読み、ブラウザで `/plugin/auth/oauth2/authorize` を開く
- `POST /plugin/mcp` をトークン無しで呼ぶと 401 と `resource_metadata`
- サインインのページ（`/plugin/sign-in`）で「Apple でサインイン」を押す（手元では Apple を通せないので、確かめの口 `POST /v1/e2e/plugin-sessions` で代える）
- 同意のページ（`/plugin/consent`）で「同意してつなぐ」か「つながない」を押す
- 食べたものをチャットで話す。AI が道具 `find_foods` → `record_meal` を呼ぶ。消すときは道具 `delete_meal`
- 体重は、道具 `show_weight_input` のカードの「記録する」、または道具 `record_weight`
- 目標は、道具 `propose_goals` で案を見て、選んだものを道具 `decide_goal` で決める
- 今日の状況は、道具 `get_today`

## Driving it with verify-server

Preconditions:

- `SERVES_PLUGIN` が真（`start.sh` が立てる環境は真）
- 立てたばかりの回（アカウントは道具が作って消す）
- サーバーから `https://claude.ai` に届く（つなぐ相手のメタデータを本物から取る）

- **見つけるところから、消して断られるところまで。** `(. "$run/run.env"; cd server && E2E_BASE_URL="$BASE_URL" E2E_SIGN_IN_SECRET="$E2E_SIGN_IN_SECRET" pnpm exec tsx e2e/cli/connect-plugin.ts)` を回す。段ごとに1行出て、`initialize` の `serverInfo.name` が `nu-tori`、最後の行が `アカウントを消したあと、同じトークンが 401 になった`、終了コードが 0。同意のページに相手のホスト・規約・ポリシーが出て、許すと道具の一覧が読める。許す前と、退会のあとは 401
- **食事を記録して消す。** 同じ道具の続きで通る。返事に栄養の合計と今日の残りがある。`/v1/sync/pull` に、推定済みの食事・料理・材料が届き、`entryMethod` は `usual_dish`。同じ要求のやり直しで増えない。`delete_meal` のあとに取りに行くと食事が消えている
- **体重を記録する。** 同じ道具の続きで通る。記録したあと、返った `weightId` を `correctsWeightId` に渡して直す。取りに行くと直した値の体重の記録が1つだけあり、`get_today` の最後の体重が変わる。ここまでが通ると `道具で記録した食事と体重がアプリに届き、消した食事が消えた` が出る
- **目標を決める。** 同じ道具の続きで通る。`propose_goals` の返事に、ゆるめ・標準・ハードの案と、医療の助言でないことの一文がある。標準の案を `decide_goal` に渡すと、取りに行ったときに目標が1つ届き、やり直しても増えず、`get_today` に1日の目安が出る。`道具で決めた目標がアプリに届き、今日の状況に1日の目安が出た` が出る
- **体重の入力カード。** `node .agents/skills/verify-server/scripts/weight-card.js <画像を置くフォルダ>` を回す（サーバーは要らない）。偽のホストの中でカードを開き、入力・記録・直し・失敗からのやり直し・描き直し・毎朝の頼みを押す。どの行も `ok` で、終了コードが 0。画像は明るい・暗い配色とスマホの幅
- **断る要求と、開いていない環境。** 手元のサーバーでは通さず、`cd server && pnpm exec vitest run src/plugin src/http/plugin-routes src/durable-object/plugin-records.test.ts src/durable-object/plugin-goals.test.ts` で見る

## Gotchas

- 道具が `公開の情報が…を指している` で止まったら、サーバーを `start.sh` で立て直す
- 認可サーバーは、`sec-fetch-mode: cors` の要求（Node の `fetch`）には転送の代わりに JSON で行き先を返す。ブラウザと同じ転送を見るなら、`curl` に `-H 'accept: text/html'` を付ける
