# エージェントの設定

skill の置き場とリンク、サブエージェントの定義、MCP の設定のそろいは、`scripts/check scripts`（`scripts/contracts/agent-config-sync.js`）が見る。

## スキル

外のリポジトリの skill は `skills-lock.json` で管理する（`npx skills add <リポジトリ> -s <名前> -a claude-code -a codex` で入れる）。更新は、作業の PR とは別の PR（ブランチ `claude/update-skills-<日付>`）で取り込む。更新で上書きされるため、lock にある skill は直接編集しない。

更新の PR は、開発者が何が変わるかを知ってから merge を決める（2026-12-23 に開発者が決めた）。差分を読み、PR の本文の `## スキルごとの変更` に、変わったスキルごとに次を平易な日本語で書く。merge を頼むときは、PR のリンクだけで済ませず、この節の中身を添える。

- 何をするスキルか（1文）
- 使うと何が変わるか。動きが変わらない直し（書式、言い回し）なら、そう書く
- 気をつけること（新しく動かすコマンド、外への通信、このリポジトリの決まりとの食い違い）。無ければ「無い」と書く

- emilkowalski/skills は、nu-tori の道具（SwiftUI のアプリと Hono の静的なサイト）で使うアニメーションと見た目の skill と、案内役の `ask-emil` を入れた。React・React Native・Sonner 向けの `animate-expo`・`ask-sonner`・`pick-ui-library`・`mobile-native`、Swift の書き方を `docs/agents/languages/swift.md` と別に決める `write-swift`、決まりの置き場を `docs/agents/decisions.md` と別に決める `learn-taste` は入れていない。`prototype` は mattpocock/skills の `prototype` と名前がぶつかり、lock は名前で引くので入れられない。`ask-emil` の案内は、入れていない skill も指す。案内が指す `/prototype` は、このリポジトリでは mattpocock/skills のもの
- mattpocock/skills の `wayfinder`・`to-tickets`・`implement`・`implement-spec`・`triage` と、自作の `dispatch` は入れない（#1177、#1262）。案内役の `ask-matt` と、雛形の `setup-matt-pocock-skills` は、入れていないものも指す
- `byethrow` は、`@praha/byethrow-docs` の `init claude` が書き出す skill を、`server/` の依存から docs を引く形に直したもの
- `verify-server` と `verify-ios` は、pstack の `/pstack:create-verification-skill` で作った nu-tori のファイルなので、直接直す
- 予定のタスクが回す手順（`weekly-release`・`fix-main-ui-test`・`monthly-finance`）は、タスクのプロンプトがスキルを指すだけにし、手順を直すときはスキルを直す
- `erd-design` は、開発者がほかのリポジトリでも使う自作の skill。どのリポジトリでも使える形に保ち、このリポジトリに固有の前提は `docs/agents/table-design.md` に書く

## pstack

pstack は Claude Code のプラグイン `pstack@cursor-plugins` で入れ、リポジトリでは版を持たない。クラウドでは環境 `nu-tori` のセットアップスクリプトが新しいコンテナのたびに最新の版を入れ、手元（Mac）では手で上げるまで版が変わらない（#903）

pstack の原則やスキルは Skill ツールでは呼べないので、`skills/<名前>/SKILL.md` を次の置き場から順に探して読む。

1. `~/.claude/plugins/cache/cursor-plugins/pstack/<一番新しい版>/`
2. `~/.cursor/plugins/` の下で、`.cursor-plugin/plugin.json` の `version` が一番新しいもの
3. どちらにも無いとき（Codex など）: `https://raw.githubusercontent.com/cursor/plugins/main/pstack/`

## サブエージェントの定義

決まった頼みで繰り返し立てるサブエージェントは、定義にしてリポジトリに置く。Cursor は Claude Code と Codex の定義の両方を読む。照合のレビュー役（`policy-review`・`spec-review`・`behavior-review`）は、Bash を git の差分を読むために残す

## hook

確かめることは `scripts/check` と CI に置き、Claude Code の hook は便利のためだけに使う（Codex と Cursor では hook が動かない）。

- `session-start.sh`（クラウドで始めたとき）: 履歴は、浅いと `git log`・`git blame`・変更の多い所の調べものが数十コミットで切れて取り違えたため全部取る（#932）。依存は、サブエージェントがライブラリのソースを読めるよう入れる（無いと CDN から取り直していた）
- `warn-behind-main.sh`（クラウドで続けたとき〈resume・compact・clear〉と、手元で始めたときと続けたとき）: 作業ツリーが origin/main より遅れていたら知らせ、手元では main を取り込ませる。長いセッションのあいだに main が進み、古い版の働き方の文書を読んでチケットを切り違えたため。手元の worktree は古い main から作られ、まだ無い道具を探して止まったため
- `block-pkill-f.sh`（Bash を呼ぶ前）: `pkill -f`・`pgrep -f`（`-af` のような束ね方と `--full` を含む）を含むコマンドを止め、終わりの知らせを待つか PID を指して止めるよう返す。`-f` はコマンドライン全体に当たり、そのパターンを含む自分のシェルまで止める（exit 144）。`AGENTS.md` の注意書きだけでは、1週間に4つのセッションで起きたため（#787）
- `remind-no-comments.sh`（`git commit` の前）: poteto-mode でも no-comments・no-prose は自動では回らないため（#1268）。足したコメントを CI で落とす案は、通す印で抜けられるので採らない（2026-12-13 に開発者が決めた）

## 許可のルール

`.claude/settings.json` の `permissions` に書いたルールは、auto モードの判断より先に効く（[permission-modes](https://code.claude.com/docs/en/permission-modes#how-the-classifier-evaluates-actions) の「Actions matching your allow, ask, or deny rules resolve immediately」）。`Bash(*)` のように何でも走らせられるルールは、auto モードに入ると外される。ルールは deny・ask・allow の順に見られ、ask に当たると auto モードでも確認に回る。auto モードが同じ操作を通したり拒んだりしたもののうち、いつも通すと決めたものを `permissions` に足し、理由をこの節に書く（#566）。merge を通すルールの理由は `docs/agents/git.md` にある

- `git commit --amend`: WIP コミットをまとめるため（`docs/agents/git.md`）。手元のコミットを書き換えるだけで、main に届くのは下の force push を経たときだけなので、ブランチは絞らない
- `git push --force-with-lease origin claude/<名前>`: amend したブランチを上げ直すため。`*` は空白も含めて何にでも当たり、`claude/x main` や `claude/x:main` で main を書き換えられるので、ブランチ名のあとに続きがある形と `main` を含む形は ask で確認に回す。`claude/x:<main 以外のブランチ>` のようにコロンで別のブランチへ上げる形は、確かめずに通ってしまう。末尾の `:*` は `*` と同じに読まれ、コロンを当てるルールが書けないため。クラウドのセッションは作業ブランチにしか push できないので、ほかのブランチを書き換えうるのは手元のセッションだけになる。上げ直し方は `docs/agents/git.md`
- `mcp__claude-code-remote__delete_trigger`: セッションが自分で作った予約（`send_later` など）を消すため。ルールは誰が作った予約かを見分けないので、消すのは自分で作ったものだけにする

## MCP

- Xcode の MCP（`xcrun mcpbridge`）は MobileBuildMCP（`scripts/mobilebuildmcp`）の中継で呼ぶ
- Codex はプロジェクトを信頼したとき、Cursor は Customize でサーバーを一度オンにしたときに読む
