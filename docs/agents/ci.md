# CI

- main のルールセットでは `check.yml` の `ios-app` 以外のジョブをすべて必須にする。必須のジョブは `paths` でなくジョブの条件で飛ばす。必須にしないワークフロー（デプロイ、`ios-ui-test.yml`）は `paths` で飛ばしてよい
- actionlint は `.github/dependabot.yml` を読まないので、そこを変えても検査にはかからない
- GitHub Actions の秘密の値は、main からだけ使える Environment に置く（ADR-0010）
- ジョブと、そこから呼ぶスクリプトを足す・直すときは、pstack の `principle-make-operations-idempotent` を読む
- `dependency-pr.yml` と `update-swift-packages.yml` は、`GITHUB_TOKEN` でなく、このリポジトリ用の GitHub App のトークン（`actions/create-github-app-token`）で GitHub を操作する。`GITHUB_TOKEN` で出した PR やマージは、ほかのワークフロー（check、deploy、`ios-ui-test.yml`）を起動しないため
- 開発用の環境で主な流れを確かめるジョブ（`deploy.yml` の `main-flow-on-development`）は、必須のチェックにせず、本番のデプロイは待たない。秘密の値 `E2E_SIGN_IN_SECRET` は、開発用の Environment と開発用の Worker に同じ値を置き、本番の Environment にも本番の Worker にも置かない（守り方は `docs/agents/server-e2e.md`）
- iOS のアプリは、PR ではビルド（UI テストのビルドを含む）までを確かめ、UI テストは main への push と、手で始めたときだけ回す。PR の merge は UI テストを待たない。main で落ちたら、ワークフローが落ちたテストごとに Issue を立て、毎朝の予定のタスクが `fix-main-ui-test` で直す（merge の条件は `docs/agents/review.md` の「main で落ちた UI テストを直す PR」）。見本の場面の生の画面を撮る回は `docs/agents/ios-release.md` の「スクリーンショット」

  **Why:** PR の回は merge の判断に使われず、落ちるのも PR のせいでない揺れだった。CI でしか出ない落ち方（競り合い、Mac と CI の Xcode の版のずれ）は、main の回で気づける
