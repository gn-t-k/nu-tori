# エージェントの設定

## スキル

外のリポジトリの skill は `skills-lock.json` で管理し（入れ元は各項目の `source`。`npx skills add <リポジトリ> -s <名前> -a claude-code -a codex` で入れる）、`.claude/hooks/session-start.sh` がクラウドのセッションの開始時に、lock にある skill の更新をまとめて確かめる。更新は、作業ツリーに触れずに別の worktree に当て、作業の PR とは別の PR（ブランチ `claude/update-skills-<日付>`）で取り込む。更新で上書きされるため、lock にある skill は直接編集しない。Claude Code は `.claude/skills/`（`.agents/skills/` へのリンク）を、Codex は `.agents/skills/` を読む。`.claude/skills/` にだけある `model-based-ui-design` は、Codex からは見えない。

- lock の外の skill は、`.agents/skills/<名前>/` に置いて `.claude/skills/` からリンクする。自動更新は lock にある名前だけを入れ直し、ほかは触らない。この決まりより前に置いた `model-based-ui-design` は `.claude/skills/` にだけあり、移すかは決めていない
- emilkowalski/skills は、nu-tori の道具（SwiftUI のアプリと Hono の静的なサイト）で使うアニメーションと見た目の skill と、案内役の `ask-emil` を入れた。React・React Native・Sonner 向けの `animate-expo`・`ask-sonner`・`pick-ui-library`・`mobile-native`、Swift の書き方を `CODING_STANDARDS.md` と別に決める `write-swift`、決まりの置き場を `docs/agents/decisions.md` と別に決める `learn-taste` は入れていない。`prototype` は mattpocock/skills の `prototype` と名前がぶつかり、lock は名前で引くので入れられない。`ask-emil` の案内は、入れていない skill も指す。案内が指す `/prototype` は、このリポジトリでは mattpocock/skills のもの
- mattpocock/skills の `wayfinder` は、働き方から外したので入れていない（#1177）。案内役の `ask-matt` と、雛形の `setup-matt-pocock-skills` は、入れていない `/wayfinder` も指す
- `byethrow` は、`@praha/byethrow-docs` の `init claude` が書き出す skill を、`server/` の依存から docs を引く形に直したもの
- `verify-server` と `verify-ios` は、pstack の `/pstack:create-verification-skill` で作ったサーバーとアプリの検証スキル。pstack の生成先（`.claude/skills/`）でなく、この決まりどおり `.agents/skills/` に置いた。nu-tori のファイルなので、直接直す。中の道具（`scripts/*.sh`）は `scripts/check scripts` が ShellCheck にかける
- `weekly-release` は、毎週水曜の予定のタスクが回す、App Store に出す手前まで整える手順（`docs/agents/ios-release.md` の「App Store に出す」）。予定のタスクのプロンプトはこのスキルを指すだけにし、手順を直すときはスキルを直す
- `erd-design` は、開発者がほかのリポジトリでも使う自作の skill。どのリポジトリでも使える形に保ち、このリポジトリに固有の前提は `docs/agents/table-design.md` に書く

pstack は Claude Code のプラグイン `pstack@cursor-plugins` で入れ、リポジトリで確かめた版を `pstack-lock.json` に書く。クラウドでは環境 `nu-tori` のセットアップスクリプトが新しいコンテナのたびに最新の版を入れ、手元（Mac）では手で上げるまで版が変わらない（#903）。版は、入っている版が lock より新しいと `check-pstack.sh` が知らせたときに、作業の PR とは別の PR（ブランチ `claude/update-pstack-<日付>`）で lock を上げる。手元の版が lock より古いと知らされたら、手元のプラグインを上げる

## サブエージェントの定義

決まった頼みで繰り返し立てるサブエージェントは、定義にしてリポジトリに置く。中身の正本は Claude Code の `.claude/agents/<名前>.md` に書き、Codex の `.codex/agents/<名前>.toml` には、その本文を読むよう指す1行だけを置く。Cursor は両方を読む。

- `preferences-review`: 好みのレビューを1周回す（`docs/agents/review.md` の「照合の回し方」）。レビュー役はコードを直さないので、書く道具を外す。入れ子のサブエージェントに頼むと結果を待たずに返したことがある（#544）ので、`Agent` も外す。Bash は git の差分を読むために残す
- `policy-review`: ポリシーの照合を1周回す（`docs/agents/review.md` の「照合の回し方」）。道具を外す理由は `preferences-review` と同じ
- `docs-review`: 文書の照合を1周回す（`docs/agents/review.md` の「照合の回し方」）。道具を外す理由は `preferences-review` と同じ

## hook

確かめることは `scripts/check` と CI に置き、Claude Code の hook は便利のためだけに使う（Codex と Cursor では hook が動かない）。

- `session-start.sh`（クラウドで始めたとき）: 浅い clone の履歴を全部取り（`git fetch --unshallow`）、Swift とサーバーの依存を入れ、`skills-lock.json` の skill の更新を確かめる。履歴は、浅いと `git log`・`git blame`・変更の多い所の調べものが数十コミットで切れて取り違えたため取る（#932。測ると3秒ほど、`.git` が 10MB ほど増える）。async で動くが、ほかの準備より先に回すので、ふつうは最初のターンのうちに終わる。落ちたら hook が知らせる。依存は、サブエージェントがライブラリのソースを読めるよう入れる（無いと CDN から取り直していた）
- `check-pstack.sh`（クラウドと手元で始めたとき）: 入っている pstack の版が `pstack-lock.json` と違えば、「スキル」の上げ方を知らせる
- `warn-behind-main.sh`（クラウドで続けたとき〈resume・compact・clear〉と、手元で始めたときと続けたとき）: 作業ツリーが origin/main より遅れていたら知らせ、手元では main を取り込ませる。長いセッションのあいだに main が進み、古い版の働き方の文書を読んでチケットを切り違えたため。手元の worktree は古い main から作られ、まだ無い道具を探して止まったため
- `block-pkill-f.sh`（Bash を呼ぶ前）: `pkill -f`・`pgrep -f`（`-af` のような束ね方と `--full` を含む）を含むコマンドを止め、終わりの知らせを待つか PID を指して止めるよう返す。`-f` はコマンドライン全体に当たり、そのパターンを含む自分のシェルまで止める（exit 144）。`AGENTS.md` の注意書きだけでは、1週間に4つのセッションで起きたため（#787）。文字列に書いただけでも止まるので、コミットメッセージや本文に書くときは Write で書いたファイルで渡す（heredoc も止まる）

## 許可のルール

`.claude/settings.json` の `permissions` に書いたルールは、auto モードの判断より先に効く（[permission-modes](https://code.claude.com/docs/en/permission-modes#how-the-classifier-evaluates-actions) の「Actions matching your allow, ask, or deny rules resolve immediately」）。`Bash(*)` のように何でも走らせられるルールは、auto モードに入ると外される。ルールは deny・ask・allow の順に見られ、ask に当たると auto モードでも確認に回る。auto モードが同じ操作を通したり拒んだりしたもののうち、いつも通すと決めたものを `permissions` に足し、理由をこの節に書く（#566）。merge を通すルールの理由は `docs/agents/git.md` にある

- `git commit --amend`: WIP コミットをまとめるため（`docs/agents/git.md`）。手元のコミットを書き換えるだけで、main に届くのは下の force push を経たときだけなので、ブランチは絞らない
- `git push --force-with-lease origin claude/<名前>`: amend したブランチを上げ直すため。`*` は空白も含めて何にでも当たり、`claude/x main` や `claude/x:main` で main を書き換えられるので、ブランチ名のあとに続きがある形と `main` を含む形は ask で確認に回す。`claude/x:<main 以外のブランチ>` のようにコロンで別のブランチへ上げる形は、確かめずに通ってしまう。末尾の `:*` は `*` と同じに読まれ、コロンを当てるルールが書けないため。クラウドのセッションは作業ブランチにしか push できないので、ほかのブランチを書き換えうるのは手元のセッションだけになる。上げ直し方は `docs/agents/git.md`
- `mcp__claude-code-remote__delete_trigger`: セッションが自分で作った予約（`send_later` など）を消すため。ルールは誰が作った予約かを見分けないので、消すのは自分で作ったものだけにする

## MCP

- MCP のサーバーは、Claude Code（`.mcp.json`）・Codex（`.codex/config.toml`）・Cursor（`.cursor/mcp.json`）の3つの設定に同じものを置き、版や環境変数は起動スクリプト（`scripts/mobilebuildmcp`）の1か所に書く。Codex はプロジェクトを信頼したとき、Cursor は Customize でサーバーを一度オンにしたときに読む
- Xcode の MCP（`xcrun mcpbridge`）は、各ツールの MCP の設定に直接置かず、MobileBuildMCP の中継で呼ぶ
