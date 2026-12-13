# エージェントの設定

skill の置き場とリンク、サブエージェントの定義、MCP の設定のそろいは、`scripts/check scripts`（`scripts/agent-config-sync`）が見る。

## スキル

外のリポジトリの skill は `skills-lock.json` で管理し（入れ元は各項目の `source`。`npx skills add <リポジトリ> -s <名前> -a claude-code -a codex` で入れる）、`.claude/hooks/session-start.sh` がクラウドのセッションの開始時に、lock にある skill の更新をまとめて確かめる。更新は、作業ツリーに触れずに別の worktree に当て、作業の PR とは別の PR（ブランチ `claude/update-skills-<日付>`）で取り込む。更新で上書きされるため、lock にある skill は直接編集しない。

- emilkowalski/skills は、nu-tori の道具（SwiftUI のアプリと Hono の静的なサイト）で使うアニメーションと見た目の skill と、案内役の `ask-emil` を入れた。React・React Native・Sonner 向けの `animate-expo`・`ask-sonner`・`pick-ui-library`・`mobile-native`、Swift の書き方を `docs/agents/languages/swift.md` と別に決める `write-swift`、決まりの置き場を `docs/agents/decisions.md` と別に決める `learn-taste` は入れていない。`prototype` は mattpocock/skills の `prototype` と名前がぶつかり、lock は名前で引くので入れられない。`ask-emil` の案内は、入れていない skill も指す。案内が指す `/prototype` は、このリポジトリでは mattpocock/skills のもの
- mattpocock/skills の `wayfinder` は、働き方から外したので入れていない（#1177）。`to-tickets`・`implement`・`implement-spec` も、チケットに分けて組み立てる流れをやめたので外した。作業はプロジェクトのチャットとスレッドで始めるので、自作の `dispatch` と、振り分けの `triage` も消した（#1262）。案内役の `ask-matt` と、雛形の `setup-matt-pocock-skills` は、入れていない `/wayfinder` も指す
- `byethrow` は、`@praha/byethrow-docs` の `init claude` が書き出す skill を、`server/` の依存から docs を引く形に直したもの
- `verify-server` と `verify-ios` は、pstack の `/pstack:create-verification-skill` で作ったサーバーとアプリの検証スキル。pstack の生成先（`.claude/skills/`）でなく、この決まりどおり `.agents/skills/` に置いた。nu-tori のファイルなので、直接直す。中の道具（`scripts/*.sh`）は `scripts/check scripts` が ShellCheck にかける
- `weekly-release` は、毎週水曜の予定のタスクが回す、App Store に出す手前まで整える手順（`docs/agents/ios-release.md` の「App Store に出す」）。予定のタスクのプロンプトはこのスキルを指すだけにし、手順を直すときはスキルを直す
- `fix-main-ui-test` は、毎朝の予定のタスクが回す、main で落ちた UI テストを直す手順。プロンプトの扱いは `weekly-release` と同じ
- `monthly-finance` は、毎月の予定のタスクが回す、前の月のお金の数字をダッシュボードに書く手順（`docs/agents/read-finance.md`）。プロンプトの扱いは `weekly-release` と同じ
- `erd-design` は、開発者がほかのリポジトリでも使う自作の skill。どのリポジトリでも使える形に保ち、このリポジトリに固有の前提は `docs/agents/table-design.md` に書く

pstack は Claude Code のプラグイン `pstack@cursor-plugins` で入れ、リポジトリでは版を持たない。クラウドでは環境 `nu-tori` のセットアップスクリプトが新しいコンテナのたびに最新の版を入れ、手元（Mac）では手で上げるまで版が変わらない（#903）

## サブエージェントの定義

決まった頼みで繰り返し立てるサブエージェントは、定義にしてリポジトリに置く。Cursor は Claude Code と Codex の定義の両方を読む。照合のレビュー役（`policy-review`・`spec-review`・`behavior-review`）は、Bash を git の差分を読むために残す

## hook

確かめることは `scripts/check` と CI に置き、Claude Code の hook は便利のためだけに使う（Codex と Cursor では hook が動かない）。

- `session-start.sh`（クラウドで始めたとき）: 浅い clone の履歴を全部取り（`git fetch --unshallow`）、Swift とサーバーの依存を入れ、`skills-lock.json` の skill の更新を確かめる。履歴は、浅いと `git log`・`git blame`・変更の多い所の調べものが数十コミットで切れて取り違えたため取る（#932。測ると3秒ほど、`.git` が 10MB ほど増える）。async で動くが、ほかの準備より先に回すので、ふつうは最初のターンのうちに終わる。落ちたら hook が知らせる。依存は、サブエージェントがライブラリのソースを読めるよう入れる（無いと CDN から取り直していた）
- `warn-behind-main.sh`（クラウドで続けたとき〈resume・compact・clear〉と、手元で始めたときと続けたとき）: 作業ツリーが origin/main より遅れていたら知らせ、手元では main を取り込ませる。長いセッションのあいだに main が進み、古い版の働き方の文書を読んでチケットを切り違えたため。手元の worktree は古い main から作られ、まだ無い道具を探して止まったため
- `block-pkill-f.sh`（Bash を呼ぶ前）: `pkill -f`・`pgrep -f`（`-af` のような束ね方と `--full` を含む）を含むコマンドを止め、終わりの知らせを待つか PID を指して止めるよう返す。`-f` はコマンドライン全体に当たり、そのパターンを含む自分のシェルまで止める（exit 144）。`AGENTS.md` の注意書きだけでは、1週間に4つのセッションで起きたため（#787）
- `remind-no-comments.sh`（Bash で `git commit` を呼ぶとき）: pstack の no-comments と no-prose を思い出させる文を返すだけで、止めない。poteto-mode で動いても2つは自動では回らず、#1268 でコメントが27個残ったため。足したコメントを CI で落とす案は、通す印を付ければ抜けられて意味が無いので採らなかった（2026-12-13 に開発者が決めた）

## 許可のルール

`.claude/settings.json` の `permissions` に書いたルールは、auto モードの判断より先に効く（[permission-modes](https://code.claude.com/docs/en/permission-modes#how-the-classifier-evaluates-actions) の「Actions matching your allow, ask, or deny rules resolve immediately」）。`Bash(*)` のように何でも走らせられるルールは、auto モードに入ると外される。ルールは deny・ask・allow の順に見られ、ask に当たると auto モードでも確認に回る。auto モードが同じ操作を通したり拒んだりしたもののうち、いつも通すと決めたものを `permissions` に足し、理由をこの節に書く（#566）。merge を通すルールの理由は `docs/agents/git.md` にある

- `git commit --amend`: WIP コミットをまとめるため（`docs/agents/git.md`）。手元のコミットを書き換えるだけで、main に届くのは下の force push を経たときだけなので、ブランチは絞らない
- `git push --force-with-lease origin claude/<名前>`: amend したブランチを上げ直すため。`*` は空白も含めて何にでも当たり、`claude/x main` や `claude/x:main` で main を書き換えられるので、ブランチ名のあとに続きがある形と `main` を含む形は ask で確認に回す。`claude/x:<main 以外のブランチ>` のようにコロンで別のブランチへ上げる形は、確かめずに通ってしまう。末尾の `:*` は `*` と同じに読まれ、コロンを当てるルールが書けないため。クラウドのセッションは作業ブランチにしか push できないので、ほかのブランチを書き換えうるのは手元のセッションだけになる。上げ直し方は `docs/agents/git.md`
- `mcp__claude-code-remote__delete_trigger`: セッションが自分で作った予約（`send_later` など）を消すため。ルールは誰が作った予約かを見分けないので、消すのは自分で作ったものだけにする

## MCP

- Xcode の MCP（`xcrun mcpbridge`）は MobileBuildMCP（`scripts/mobilebuildmcp`）の中継で呼ぶ
- Codex はプロジェクトを信頼したとき、Cursor は Customize でサーバーを一度オンにしたときに読む
