# Claude や ChatGPT からの接続

ユーザーは Claude や ChatGPT に nu-tori の接続を足し、ブラウザで Apple のアカウントにサインインして、何を許すかを確かめて同意する。同意すると、その AI が nu-tori の MCP の口につながる。

## Sub-features

- `plugin-discovery` 許しの無い要求に 401 と公開の情報の場所を返し、そこから認可サーバーが見つかる
- `plugin-consent` 同意のページに、相手の名前と ID、戻る先、許すこと、規約が出る。同意すると相手に戻る
- `plugin-connect` トークンを受け取って MCP の口につながり、更新したトークンでもつながる
- `plugin-account-deleted` アカウントを消すと、期限の残ったトークンでもつながらない

## How to get to it (user POV)

- Claude か ChatGPT の設定で、`<サーバーの origin>/plugin/mcp` を接続に足す。AI が `/.well-known/*` を読み、ブラウザで `/plugin/auth/oauth2/authorize` を開く
- サインインのページ（`/plugin/sign-in`）で「Apple でサインイン」を押す（手元では Apple を通せないので、確かめの口 `POST /v1/e2e/plugin-sessions` で代える）
- 同意のページ（`/plugin/consent`）で「同意してつなぐ」か「つながない」を押す

## Driving it with verify-server

Preconditions:

- 立てたばかりの回（アカウントは道具が作って消す）
- サーバーから `https://claude.ai` に届く（つなぐ相手のメタデータを本物から取る）

- **見つけるところから、消して断られるところまで。** `(. "$run/run.env"; cd server && E2E_BASE_URL="$BASE_URL" E2E_SIGN_IN_SECRET="$E2E_SIGN_IN_SECRET" pnpm exec tsx e2e/cli/connect-plugin.ts)` を回す。段ごとに1行出て、`initialize` の `serverInfo.name` が `nu-tori`、最後の行が `アカウントを消したあと、同じトークンが 401 になった`、終了コードが 0

## Gotchas

- `start.sh` は `--infer-origin-from-routes=false` を付けて立てる。付けずに立てると、公開の情報が本物の開発用のサーバーの URL になり、道具は `公開の情報が…を指している` で止まる
- 認可サーバーは、`sec-fetch-mode: cors` の要求（Node の `fetch`）には転送の代わりに JSON で行き先を返す。ブラウザと同じ転送を見るなら、`curl` に `-H 'accept: text/html'` を付ける
