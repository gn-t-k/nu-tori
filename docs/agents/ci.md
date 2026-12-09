# CI

- CI は変わったパスでジョブを分け、main のルールセットでは `check.yml` の `ios-app` 以外のジョブをすべて必須にする。飛ばすのはジョブの条件（変わったファイルを判定するステップ）で行い、文書（`*.md`）だけの変更ではジョブを飛ばす。ワークフローの `paths` で飛ばすと、必須のチェックが保留のまま残る。どのパスがどの対象に当たるかの決まりは `scripts/check` に1か所だけ置き、`changes` のジョブは PR の差分を `scripts/check --pick-targets` に渡す。比べる範囲と、差分が取れないときにすべてを確かめることは、呼ぶ側が決める。必須にしないワークフロー（デプロイ、`ios-ui-test.yml`）は `paths` で飛ばしてよい
- ワークフロー（`.github/workflows/` の下のどれでも）と `.github/dependabot.yml` と `.github/actionlint.yaml` と `ios/ci_scripts/` を変えたら、`scripts` のジョブを回す。ジョブの中の `scripts/check scripts` が、ワークフローを actionlint にかけ（`run` の中身は同じ版の ShellCheck に渡す）、`ios/ci_scripts/` のシェルを ShellCheck にかける。actionlint は `dependabot.yml` を読まないので、そこを変えた回は選ばれても検査にはかからない。独自のランナーのラベル（`xcode-27`）は `.github/actionlint.yaml` に書く
- ワークフローは、先頭に `defaults: run: shell: bash` を置き、`shell:` に bash のほかを書かない。`scripts/workflow-pipefail` が見る

  **Why:** `shell` を指定しない `run` は `bash -e` で動き、`pipefail` が効かない。パイプの前の `gh api` が落ちても、ステップは成功のまま進み、Issue を二重に立てうる不具合が2度出た（#828、#832）。actionlint の ShellCheck はこの抜けを見ない。ジョブの既定にだけ置くと、ジョブを足したときに漏れるので、ワークフローの既定に置く
- エージェントが読む文書の変更では、文書だけの変更でも `scripts` のジョブを回し、文書のあいだで同じ段落か箇条書きの1項目が重なっていないかを `scripts/agent-docs-duplicates` で見る。どれをエージェントが読む文書とするかは、そのスクリプトにある（#930）
- GitHub Actions の秘密の値は、main からだけ使える Environment に置く（ADR-0010）
- ジョブと、そこから呼ぶスクリプトを足す・直すときは、pstack の `principle-make-operations-idempotent` を読む
- 依存の PR をマージし、落ちた PR の Issue を扱う `dependency-pr.yml` と、Swift Package を上げる `update-swift-packages.yml` は、`GITHUB_TOKEN` でなく、このリポジトリ用の GitHub App のトークン（`actions/create-github-app-token`）で GitHub を操作する。`GITHUB_TOKEN` で出した PR やマージは、ほかのワークフロー（check、deploy、`ios-ui-test.yml`）を起動しないため。App の Client ID は変数 `DEPENDENCY_APP_CLIENT_ID`、秘密鍵は秘密の値 `DEPENDENCY_APP_PRIVATE_KEY` として、main からだけ使える Environment `dependency-updates` に置く。依存の PR の扱い方は `docs/agents/dependencies.md`
- 開発用の環境で主な流れを確かめるジョブ（`deploy.yml` の `main-flow-on-development`）は、開発用の Worker のデプロイのあとに、`server/e2e/cli/run-main-flow.ts` が本物の API を通す。必須のチェックにせず、本番のデプロイは待たない。main で落ちたら、ワークフローが `needs-triage` と `bug` の Issue を立て、緑に戻ったら閉じる。使う秘密の値 `E2E_SIGN_IN_SECRET` は、開発用の Environment の GitHub Actions の秘密の値と、開発用の Worker の秘密の値（`wrangler secret put E2E_SIGN_IN_SECRET`）に、同じ値を置く。本番の Environment にも本番の Worker にも置かない（守り方は `docs/agents/server-e2e.md`）
- iOS のアプリは、PR ではビルド（UI テストのビルドを含む）までを確かめ、UI テストは main への push と、手で始めたときだけ回す。PR は Mac の結果で merge する（手順は `ios/AGENTS.md` の「確かめる」）。main で落ちたら、ワークフローが落ちたテストごとに Issue を立て（題と本文に、テストの名前と失敗の要約を書く。テストの前に止まった回は、ワークフローの名前の Issue を1つ）、緑に戻ったら閉じる。その Issue は次の PR より先に直す。見本の場面の生の画面を撮る回（`scripts/check ios-screenshots`）は、同じ `ios-ui-test.yml` を `target` の入力で手で始めたときだけ回り、Issue を立てない（回し方は `docs/agents/ios-release.md` の「スクリーンショット」）

  **Why:** PR の回は merge の判断に使われず、落ちるのも PR のせいでない揺れだった。CI でしか出ない落ち方（競り合い、Mac と CI の Xcode の版のずれ）は、main の回で気づける。手で始める回は、Mac が閉じている日の PR が UI テストの結果無しで merge されないために残す（経緯は [#478](https://github.com/gn-t-k/nu-tori/issues/478) の解決コメント）
