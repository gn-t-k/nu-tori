# エージェントの道具と CI

## スキル

外のリポジトリの skill は `skills-lock.json` で管理し（入れ元は各項目の `source`。`npx skills add <リポジトリ> -s <名前> -a claude-code -a codex` で入れる）、`.claude/hooks/session-start.sh` がクラウドのセッションの開始時に、lock にある skill の更新をまとめて確かめる。更新は、作業ツリーに触れずに別の worktree に当て、作業の PR とは別の PR（ブランチ `claude/update-skills-<日付>`）で取り込む。更新で上書きされるため、lock にある skill は直接編集しない。Claude Code は `.claude/skills/`（`.agents/skills/` へのリンク）を、Codex は `.agents/skills/` を読む。`.claude/skills/` にだけある `model-based-ui-design` は、Codex からは見えない。

- lock の外の skill は、`.agents/skills/<名前>/` に置いて `.claude/skills/` からリンクする。自動更新は lock にある名前だけを入れ直し、ほかは触らない。この決まりより前に置いた `model-based-ui-design` は `.claude/skills/` にだけあり、移すかは決めていない
- emilkowalski/skills は、nu-tori の道具（SwiftUI のアプリと Hono の静的なサイト）で使うアニメーションと見た目の skill と、案内役の `ask-emil` を入れた。React・React Native・Sonner 向けの `animate-expo`・`ask-sonner`・`pick-ui-library`・`mobile-native`、Swift の書き方を `CODING_STANDARDS.md` と別に決める `write-swift`、決まりの置き場を `docs/agents/decisions.md` と別に決める `learn-taste` は入れていない。`prototype` は mattpocock/skills の `prototype` と名前がぶつかり、lock は名前で引くので入れられない。`ask-emil` の案内は、入れていない skill も指す。案内が指す `/prototype` は、このリポジトリでは mattpocock/skills のもの
- mattpocock/skills の `wayfinder` は、働き方から外したので入れていない（#1177）。案内役の `ask-matt` と、雛形の `setup-matt-pocock-skills` は、入れていない `/wayfinder` も指す
- `byethrow` は、`@praha/byethrow-docs` の `init claude` が書き出す skill を、`server/` の依存から docs を引く形に直したもの
- `verify-server` と `verify-ios` は、pstack の `/pstack:create-verification-skill` で作ったサーバーとアプリの検証スキル。pstack の生成先（`.claude/skills/`）でなく、この決まりどおり `.agents/skills/` に置いた。nu-tori のファイルなので、直接直す。中の道具（`scripts/*.sh`）は `scripts/check scripts` が ShellCheck にかける
- `erd-design` は、開発者がほかのリポジトリでも使う自作の skill。どのリポジトリでも使える形に保ち、このリポジトリに固有の前提は `docs/agents/table-design.md` に書く

pstack は Claude Code のプラグイン `pstack@cursor-plugins` で入れ、リポジトリで確かめた版を `pstack-lock.json` に書く。クラウドでは環境 `nu-tori` のセットアップスクリプトが新しいコンテナのたびに最新の版を入れ、手元（Mac）では手で上げるまで版が変わらない（#903）。版は、入っている版が lock より新しいと `check-pstack.sh` が知らせたときに、作業の PR とは別の PR（ブランチ `claude/update-pstack-<日付>`）で lock を上げる。手元の版が lock より古いと知らされたら、手元のプラグインを上げる

## サブエージェント

決まった頼みで繰り返し立てるサブエージェントは、定義にしてリポジトリに置く。中身の正本は Claude Code の `.claude/agents/<名前>.md` に書き、Codex の `.codex/agents/<名前>.toml` には、その本文を読むよう指す1行だけを置く。Cursor は両方を読む。

- `preferences-review`: 好みのレビューを1周回す（`docs/agents/review.md` の「照合の回し方」）。レビュー役はコードを直さないので、書く道具を外す。入れ子のサブエージェントに頼むと結果を待たずに返したことがある（#544）ので、`Agent` も外す。Bash は git の差分を読むために残す
- `policy-review`: ポリシーの照合を1周回す（`docs/agents/review.md` の「照合の回し方」）。道具を外す理由は `preferences-review` と同じ
- `docs-review`: 文書の照合を1周回す（`docs/agents/review.md` の「照合の回し方」）。道具を外す理由は `preferences-review` と同じ

`isolation: "worktree"` で立てるサブエージェント（`/implement-spec` の実装役など）には、次の書き方を指示に入れる。worktree の見張りは、git が worktree の外で動かないと確かめられない Bash を拒む。#613 では実装役のコマンドが84回拒まれ、そのたびに打ち直した

- ファイルは Read・Write・Edit で読み書きする。heredoc でファイルを書く形と、`F=<パス>; sed -n 1,9p $F` の形が拒まれる
- Bash は1回に1つのコマンドにする。`&&`・`;` でつなぐと拒まれる
- パスと値は、変数にせず二重引用で直に書く。cd せず、worktree の中の絶対パスで指す

worktree やセッションを並べるときは、pstack の `principle-separate-before-serializing-shared-state` を読む。#613 では、並べた実装役が同じ DerivedData を取り合い、`database is locked` で落ちた

### モデル

Claude Code でサブエージェントを立てるときは、作業の種類で決まるモデルで立てる。どのモデルが何に強いかと値段は、Anthropic の文書を正とする（2026-11-29 に読んだものは `docs/research/subagent-model-selection.md`）。ここには、このリポジトリの立て方への当てはめだけを置き、版の番号は書かない。Codex と Cursor のセッションで立てるときのモデルは決めていない。

| 作業の種類 | モデル | 決める場所 |
| --- | --- | --- |
| 照合のレビュー役（上の3つ） | 各定義の `model` が正 | 定義の `model` |
| 手順と判断の基準を頼みごとに書き切れる作業（直す箇所と直し方が決まった編集、決まった語の洗い出しなど） | `sonnet` | 立てるときに `model` を渡す |
| ほか。判断が要るもの（仕様の照合、設計の照合、`/implement-spec` の実装役、調べもの、敵役の試しなど） | `opus` | 立てるときに `model` を渡す |
| 開発者が Fable を名指した作業 | `fable` | 立てるときに `model` を渡す |

- 定義に `model` が無いサブエージェント（`general-purpose`、組み込みの Plan と Explore を含む）は、どのセッションでも、表のモデルを立てるときに渡す。`.claude/settings.json` の `env` の `CLAUDE_CODE_SUBAGENT_MODEL`（`opus`）は渡し忘れの受け皿で、Mac の手元のセッションでは効いたが、別のセッションから立てたクラウドのセッションでは効かなかった（#1175）
- fork はいつも親と同じモデルで走り、設定でも `model` でも変わらない。親が Fable なら、fork せずに頼みごとを書き、表のモデルで立てる

**Why:** 2026-11-28 に、Fable のセッションが #1148 の照合と fork の7体を親と同じ Fable で立て、利用枠を使い切って追加のクレジットに入った。立てる側がどのモデルを選ぶかの基準は Anthropic の文書に無いので、ここに書き、決まって立てるものは定義で決める。Fable を名指しのときだけにした理由は、調べたファイルの「開発者の今のやり方との照らし合わせ」にある（#1151）。文書の照合は判断が混じるが、まず Sonnet で回し、見落としが出たら Opus に上げる。

## 子のセッションを読む

立てた子のセッション（`create_session`）の様子は、小さいほうから読む。`list_events` は `kinds` で絞ってもイベントの本文が大きく、出力の上限（約10万文字）を超えて読み直すことになった（#910 の親のセッションと振り返りのセッション。#933）

1. `get_session` の `status_bucket` と `post_turn_summary`（1件3千文字ほど）で、終わったか、何をしたかを見る。足りればここで止める
2. 中身が要るときは、`list_events` を `kinds` で絞って呼ぶ。`["assistant"]` は `limit: 100` でも上限に収まった。`["user"]`（ツールの結果を含む）と、絞らない呼び方は、`limit: 100` で13万〜27万文字になり、ファイルに置かれた。`["result"]` は1件に計測の値が数千文字つく
3. ファイルに置かれたら、`scripts/session-events <ファイル>` でイベントごとの1行にする（ツールの結果は頭だけにする。27万文字が2万文字ほどになった）。最後の行の `before_id` で、前のページを読む

## hook

確かめることは `scripts/check` と CI に置き、Claude Code の hook は便利のためだけに使う（Codex と Cursor では hook が動かない）。

- `session-start.sh`（クラウドで始めたとき）: 浅い clone の履歴を全部取り（`git fetch --unshallow`）、Swift とサーバーの依存を入れ、`skills-lock.json` の skill の更新を確かめる。履歴は、浅いと `git log`・`git blame`・変更の多い所の調べものが数十コミットで切れて取り違えたため取る（#932。測ると3秒ほど、`.git` が 10MB ほど増える）。async で動くが、ほかの準備より先に回すので、ふつうは最初のターンのうちに終わる。落ちたら hook が知らせる。依存は、サブエージェントがライブラリのソースを読めるよう入れる（無いと CDN から取り直していた）
- `check-pstack.sh`（クラウドと手元で始めたとき）: 入っている pstack の版が `pstack-lock.json` と違えば、上の「スキル」の上げ方を知らせる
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

## LLM の評価の鍵

LLM の評価（`server/evals/`）の鍵 `NU_TORI_ANTHROPIC_API_KEY` は、Mac とクラウドで置き場が違う（#575）。どのワークスペースのキーかは `docs/agents/server-llm.md` の「鍵と提供元」に、読み方と、無いときに止まる文言は `server/evals/read-eval-api-key.ts` にある。

- Mac: 開発者がキーチェーンに置く（置くコマンドは、止まったときの文言にある）
- Claude Code on the web: 環境 `nu-tori` の環境変数に置いてある。プロジェクトの既定の環境を `nu-tori` にしてあるので、プロジェクトのスレッドとその子のサブエージェントは鍵を読める。ほかの環境で立ったセッションは読めないので、評価を回すセッションは `nu-tori` で立てる。止まったときの文言は環境に触れないので、クラウドで止まったら、まず環境を確かめる

## Sentry を読む

Sentry の課題・イベント・スタック・端末・版・件数は、`scripts/sentry`（Sentry の公式の CLI、npm の `sentry`）で読む。版・テレメトリの停止・組織は、このスクリプトの1か所に書く。MCP の設定には Sentry を置かない。調べた経緯は `docs/research/sentry-agent-access.md`。

- 読む: `scripts/sentry issue list <project> --json`、`scripts/sentry issue view <短い ID> --json`（課題と最新のイベント）、`scripts/sentry issue events <短い ID> --full`（イベントごとのスタック）。`issue events` の CLI の既定の期間は7日で、それより前の課題は空で返るので、期間を渡さないときはスクリプトが `--period 90d` を足す
- 書き込みのコマンド（`resolve`、`archive`、`merge` など）と、Seer を使うコマンド（`explain`、`plan`）は使わない。直した課題を解決にするのは、下の「本番の知らせを Issue にする」のワークフローで、エージェントはその Issue を完了で閉じれば足りる（直した PR の `Closes #<番号>`）
- 読んだイベントの中身（端末の ID、利用者、要求のヘッダー）は、公開の Issue・PR・コメントに貼らない。貼るのはスタックの関数名と、版・OS・件数まで
- 認証は読むだけにする
  - Mac: 開発者が `scripts/sentry auth login --read-only` を一度走らせる
  - Claude Code on the web と Cursor の Cloud Agents: 読むだけの個人のトークン（スコープ `org:read`・`project:read`・`team:read`・`event:read`・`member:read`）を、環境変数 `NU_TORI_SENTRY_READ_TOKEN` に置く。Claude Code on the web は環境 `nu-tori` に置く。Cursor は Cloud Agents の Secrets に置く
  - dSYM を上げる組織のトークン（Xcode Cloud の `SENTRY_AUTH_TOKEN`）は課題を読めないので、使い回さない
- 認証の無い場所で呼ぶと `Not authenticated` で止まる。そのときは開発者に、上のどれかを頼む

## App Store Connect を読む

Xcode Cloud のビルドの成否は、GitHub の check run（app は `xcode-cloud`）で見る: `gh api repos/gn-t-k/nu-tori/commits/<sha>/check-runs`。失敗の中身、TestFlight のビルドの状態、TestFlight のフィードバックとクラッシュのログは、`scripts/app-store-connect get '<パス>'` で読む。GET だけを送り、鍵の読み方と JWT の作り方は、このスクリプトの1か所に書く。`--finance` を付けると役割 Finance の鍵（下の「お金の数字を読む」）で、販売レポートと財務レポートの口だけを呼ぶ。`--analytics` と `segment` は役割 Sales and Reports の鍵（下の「流入の数を読む」）で、Analytics Reports の口だけを呼ぶ。MCP の設定には置かない。調べた経緯は `docs/research/app-store-connect-agent-access.md`。

App Store Connect の画面は英語で出るので、文書・Issue・開発者への案内では、画面の名前（メニュー、欄、ボタン、選択肢）を英語のまま書く。説明が要るときは、英語の名前に日本語を添える。日本語に訳すと、開発者が英語に戻してページ内を検索する手間がかかる（#718）。

- 読む（`<app>` はアプリの ID `6816842705`。`--all` で次のページをたどる。出力はファイルかパイプで渡し、`echo "$変数"` で受け渡さない。zsh の `echo` は `\n` を改行に変えて JSON を壊す）
  - Xcode Cloud: `/v1/ciProducts?filter[app]=<app>`、`/v1/ciProducts/<id>/buildRuns?sort=-number&limit=5`、`/v1/ciBuildRuns/<id>/builds`（その回が組んだビルドと番号）、`/v1/ciBuildRuns/<id>/actions`、`/v1/ciBuildActions/<id>/issues`
  - TestFlight に配られたか: `/v1/builds?filter[app]=<app>&sort=-uploadedDate&limit=5&include=buildBetaDetail,betaGroups`（`processingState` が `VALID`、`buildBetaDetail` の `internalBuildState` が `IN_BETA_TESTING`）
  - フィードバック: `/v1/apps/<app>/betaFeedbackCrashSubmissions`、`/v1/betaFeedbackCrashSubmissions/<id>/crashLog`、`/v1/apps/<app>/betaFeedbackScreenshotSubmissions`
- 読んだフィードバックのメール・名前・コメント・スクリーンショット・クラッシュのログの全文・期限つきの URL は、公開の Issue・PR・コメントに貼らない。貼るのは、ビルド番号、状態、関数名、版・OS・機種、件数まで
- キーは、チームのキーで役割 Developer。読むだけの役割は無く、Developer でもフィードバックを消せるので、スクリプトを通さずに API を呼ばない
  - Mac: `.p8` を `~/.appstoreconnect/private_keys/AuthKey_<Key ID>.p8` に置き、シェルの設定に `NU_TORI_ASC_KEY_ID` と `NU_TORI_ASC_ISSUER_ID` を書く
  - Claude Code on the web と Cursor の Cloud Agents: `NU_TORI_ASC_KEY_ID`、`NU_TORI_ASC_ISSUER_ID`、`NU_TORI_ASC_PRIVATE_KEY`（`.p8` を base64 の1行にしたもの）を、Sentry のトークンと同じ置き場に置く。Cursor の `NU_TORI_ASC_PRIVATE_KEY` は Runtime Secret にする
  - GitHub Actions: 同じ3つをリポジトリの Secret に置く。`check.yml` の `ios-version` が `scripts/check-app-version` で版の番号を確かめるのに使う。鍵を作り直したら、ここも置き直す
- 鍵の無い場所で呼ぶと `Not authenticated` で止まる。そのときは開発者に、上のどれかを頼む

## App Store Connect に掲載情報を写す

`site/` の掲載情報（正本）は、`scripts/app-store-connect-listing` で App Store Connect に写す。送れる口はスクリプトの `LISTING_WRITES` に並べたもの（言語の行と審査の詳細の PATCH、スクリーンショットの予約・置き場・並べ替え）だけで、審査に出す・公開する・版を作るは送らない。いつ写すかは `docs/agents/marketing.md` の「掲載情報の置き場と変える手順」。調べた経緯は `docs/research/app-store-connect-listing-write.md`、決めたことは #1165。

- `diff`: 正本と、公開中の版（`live`）・編集できる版（`editable`）の違う欄を JSON で出す。GET だけなので、上の「App Store Connect を読む」の読むだけの鍵で動く。`[]` なら違う欄は無い
- `apply --promotional-text`: 公開中の版に、プロモーション用テキストだけを写す。版の外でいつでも変えられる
- `apply --text`: 編集できる版と App 情報（どちらも、編集できる状態の一覧はスクリプト）に、名前・サブタイトル・プライバシーポリシーの URL・プロモーション用テキスト・説明文・キーワード・サポートとマーケティングの URL・審査へのメモを写す。審査中・公開待ちのあいだは止まる
- `apply --screenshots`: 編集できる版の日本語の行に、`site/src/app-store-screenshot-images/medium/` の画像を正本の順で置く。画像は App Asset Library に、名前と中身のハッシュを `referenceName` にして上げ、同じ `referenceName` の画像があれば上げ直さない。正本に無い置き場は外す（ライブラリの画像は消さない）
  - 画面から上げた画像は `referenceName` が違うので、`diff` には違うと出る。次の版で `apply --screenshots` を回せば入れ替わる
- `diff` と `apply` は、仮の文の欄が残っていると止まる。`apply` はさらに、作業ツリーが `origin/main` のままのときだけ進み、違うものだけを送り、送ったあとに読み返して違うまま残っていないかを見る。書く行（日本語の行、審査の詳細）が無ければ止まる（行を作る口は持たない）
- 鍵は、チームのキーで役割 Marketing（`NU_TORI_ASC_LISTING_KEY_ID`・`NU_TORI_ASC_LISTING_ISSUER_ID`・`NU_TORI_ASC_LISTING_PRIVATE_KEY`）。Marketing は版を審査に出せず、公開もできないが、版を作る・ビルドを含まない提出を審査に出す・App 内課金を作るなどはできるので、スクリプトを通さずに API を呼ばない。置き場は、Mac は `.p8` を `~/.appstoreconnect/private_keys/` に置いてシェルの設定に Key ID と Issuer ID、Claude Code on the web は環境 `nu-tori`、Cursor の Cloud Agents は Secrets（`NU_TORI_ASC_LISTING_PRIVATE_KEY` は Runtime Secret）。GitHub には置かない
- 鍵の無い場所で `apply` を呼ぶと `Not authenticated` で止まる。そのときは開発者に、Mac で `scripts/app-store-connect-listing-key-wizard` を回すよう頼む

## Cloudflare を読む

サーバーの例外にならない振る舞い（Workers Logs、呼び出しの数・誤り・CPU 時間）は、`scripts/cloudflare` で読む。例外は Sentry で読む。環境と Worker の対応と呼ぶ先は、このスクリプトの1か所に書く。MCP の設定には Cloudflare を置かない。調べた経緯は `docs/research/cloudflare-agent-access.md`。

- 読む
  - ログ: `scripts/cloudflare logs <development|production> [何分前から] [parameters に足す JSON]`。例 `scripts/cloudflare logs production 60 '{"needle":{"value":"alarm"}}'`。JSON の `view`（既定 `events`、ほかに `calculations`・`invocations`）、`limit`、`filters`、`calculations`、`groupBys` は Workers Observability の問い合わせの形のまま渡す。保持は 7 日
  - 指標: `scripts/cloudflare metrics <development|production> [何時間前から]`。時刻と呼び出しの状態ごとの、要求・誤り・CPU 時間と壁時計の時間（単位はマイクロ秒）
  - LP の訪問: `scripts/cloudflare web-analytics [何日前から]`。読み方と鍵は下の「流入の数を読む」
  - DMARC: `scripts/cloudflare dmarc [何日前から]`（既定 7）。`nu-tori.app` に届いた DMARC の報告の、日（報告を受け取った日で、メールを送った日の翌日ごろ）・送り元の組織（`sourceOrgName`）・報告した組織（`orgName`）・処置（`disposition`）ごとの、通数と SPF・DKIM・DMARC に通った数。GraphQL の zone の `dmarcReportsSourcesAdaptiveGroups` を読む
  - 評価の写真: `scripts/cloudflare evals list [キーの頭]`（キー・バイト数・更新の時刻の JSON）、`scripts/cloudflare evals get <キー> <書き出すパス>`。書くのは `evals put <キー> <上げるファイル>` と `evals delete <キー>`。R2 のバケット `nu-tori-evals` に、評価のケースの写真と正解の JSON を置く（#519）。アプリの写真のバケットとは分け、写真は開発者が撮った市販品だけにする。キーは英数字と `._-/` だけにし、ケースごとに `nutrition-label/<番号>-<名前>/photo-1.jpg`（2枚目は `photo-2.jpg`）と、隣に `expected.json` を置く。開発者は撮った写真を R2 の画面の Objects → Upload で `inbox/` に上げ、どれがどのケースかをエージェントに伝えるだけにする。エージェントが写真の表示を読んで `expected.json` を書き（kcal が 4×P＋9×F＋4×C とおおよそ合うかで読み違いを確かめる）、ケースのフォルダに置いて `inbox/` から消す
- 指標を読んで、速くなった・悪くなったと判断する前に、pstack の `principle-explain-the-number` を読む
- `logs` と `metrics` は、環境を毎回引数で名指す。本番を読んだら、返事にそう書く。`dmarc` はドメインの報告で、環境の区別が無い
- 読んだ中身のうち、`accountId`、zone の ID、Durable Object の ID、要求 ID、要求の URL の値・ヘッダー・IP・User-Agent は、公開の Issue・PR・コメントに貼らない。貼るのは数・率・所要時間、経路の型、状態コード、例外の名前と `failedStage` まで。DMARC は、送り元のサーバーの IP と受け取った側のアドレスを貼らず、送り元と報告した組織の名前と、SPF・DKIM・DMARC の結果の件数まで
- トークンは読むだけにする。アカウントのトークンで、Workers の役割 `Metadata Read-Only` を `nu-tori-development` と `nu-tori-production` に絞ったものと、`Account Analytics Read` と、範囲を `nu-tori.app` に絞った zone の `Analytics Read` だけを付ける（このトークンでログの問い合わせが通ることを 2026-10-09 に、`dmarc` が通ることを 2026-10-28 に確かめた）。zone の `Analytics Read` が無いと、`dmarc` は `zone.analytics.read` の権限が無いという `authz` の誤りで止まる（#775）。デプロイ用の `CLOUDFLARE_API_TOKEN` は使わない
  - Mac: シェルの設定に `NU_TORI_CLOUDFLARE_ACCOUNT_ID` と `NU_TORI_CLOUDFLARE_READ_TOKEN` を書く
  - Claude Code on the web と Cursor の Cloud Agents: 同じ2つを、Sentry のトークンと同じ置き場に置く。Cursor の `NU_TORI_CLOUDFLARE_READ_TOKEN` は Runtime Secret にする
- 評価の写真は、上のトークンでなく、`nu-tori-evals` だけを読み書きできる R2 の Account API token（Permissions は `Object Read & Write`、バケットを `nu-tori-evals` に絞る）の、S3 互換の API の鍵の組で扱う。R2 の文書が、このトークンは REST の API で使えないとしているため。上のトークンに R2 の権限を足すと、アプリの写真のバケットまで読めてしまう。エージェントの鍵は読むだけにする決まりの例外で、ケースを足す手間を開発者から外すために書けるようにした。漏れても届くのは、開発者が撮った市販品の写真と正解の JSON だけ。作り直すときは、R2 の Overview の API Tokens の Manage で作り、鍵の組でアプリの写真のバケット（`nu-tori-production-photos` と `nu-tori-development-photos`）の一覧が 401・403 になることを `curl -s -o /dev/null -w '%{http_code}' --aws-sigv4 aws:amz:auto:s3 --user "<Access Key ID>:<Secret Access Key>" "https://$NU_TORI_CLOUDFLARE_ACCOUNT_ID.r2.cloudflarestorage.com/<バケット>?list-type=2&max-keys=1"` で確かめてから（2xx なら Revoke して作り直し、000・5xx は確かめられていない）、下の2か所に置き直す
  - Mac: シェルの設定に `NU_TORI_CLOUDFLARE_EVALS_ACCESS_KEY_ID` と `NU_TORI_CLOUDFLARE_EVALS_SECRET_ACCESS_KEY` を書く（`NU_TORI_CLOUDFLARE_ACCOUNT_ID` もいる）
  - Claude Code on the web と Cursor の Cloud Agents: 同じ2つを、Sentry のトークンと同じ置き場に置く。Cursor の `NU_TORI_CLOUDFLARE_EVALS_SECRET_ACCESS_KEY` は Runtime Secret にする
- AI Gateway のログは読まない（ゲートウェイは置いていない。`docs/agents/server-llm.md` の「鍵と提供元」）。Workers AI を呼び始めてゲートウェイを作るときに、トークンに `AI Gateway Read` を足し、スクリプトにゲートウェイの ID とログを読む口を足す。そのときも、要求と応答の本文（`request_head`・`response_head`、`.../logs/<id>/request`・`/response`）は読まない
- アカウント ID かトークンの無い場所で呼ぶと `Not authenticated` で止まる。そのときは開発者に、上のどちらかの置き場に2つとも置くよう頼む

## PostHog を読む

利用の数（出来事の件数、続き具合、ファネル、変えた前後の差）は、`scripts/posthog-query` で読む。PostHog の Query API を直接呼び、置き場（EU）と鍵の受け取り方は、このスクリプトの1か所に書く。MCP の設定には PostHog を置かない。調べた経緯は `docs/research/posthog-agent-access.md`。

- 読む: 標準入力に Query API の query を JSON で渡す。例 `echo '{"kind":"HogQLQuery","query":"SELECT count() FROM events WHERE timestamp >= now() - INTERVAL 7 DAY"}' | scripts/posthog-query`。続き具合は `RetentionQuery`、ファネルは `FunnelsQuery`、ほかは `HogQLQuery`（SQL）。率は応答に無いので、件数から自分で割る
- PostHog に送るのは本番だけ（サーバーも、iOS のリリースビルドだけ）なので、環境は名指さない。読んだのは本番の数になる
- 変えた前後の差や率を読んで判断する前に、pstack の `principle-explain-the-number` を読む
- 期間は8週ほどに絞り、人の一覧と出来事の行（`EventsQuery`、`SELECT *`）は取らない
- 読んだ中身のうち、`distinct_id`（アカウント ID）、`person_id`、`$session_id`・`$device_id`・`$anon_distinct_id` などの ID、人の属性、1人ごとの行は、公開の Issue・PR・コメントに貼らない。貼るのは集計（件数・率・差・中央値の秒、版・週ごとの内訳）までで、1〜2人の内訳は「数人」とまとめる
- 鍵は読むだけにする。個人の API キーで、スコープは `query:read` だけ（preset「Performing analytics queries」）、届く範囲は nu-tori のプロジェクトだけにする（この鍵で `HogQLQuery` と `RetentionQuery` が通ることを 2026-10-09 に確かめた）。`query:read` でも `persons` の表は読めるので、ID を外に出さないことは上の決まりで守る。Worker が人を消す `POSTHOG_PERSONAL_API_KEY` は使わない
  - Mac: シェルの設定に `NU_TORI_POSTHOG_PROJECT_ID`（プロジェクトの URL の数字）と `NU_TORI_POSTHOG_READ_KEY` を書く
  - Claude Code on the web: 同じ2つを、環境 `nu-tori` と `nu-tori-discovery` に置く
  - Cursor の Cloud Agents: 同じ2つを、Sentry のトークンと同じ置き場に置き、`NU_TORI_POSTHOG_READ_KEY` は Runtime Secret にする
- Query API はいまは無料だが、PostHog はいずれ課金すると書いている。上限はプロジェクトごとに 1 時間 2,400 回・1 分 240 回・同時 3 本・実行 10 秒で、ほかに個人の API キーで読む分には、プロジェクトごとに 1 時間に読む量の予算がある（量は公開されていない）。どれかを超えると `429` が返り、読む量の予算なら `api_queries_budget_exceeded` が付く
- プロジェクトの ID か鍵の無い場所で呼ぶと `Not authenticated` で止まる。そのときは開発者に、上のどれかの置き場に2つとも置くよう頼む

## お金の数字を読む

月の固定費と予算の残りは、非公開の Artifact のダッシュボード「nu-tori のお金」（https://claude.ai/artifact/HsGSVBjymQjzaGhqSHPCRH 、Dashboard の型）に、月に1行ずつ書く。式と取る先の正本は #591 の解決コメントと、#759・#760 の閉じたときのコメント。

```mermaid
flowchart LR
  T["定期のタスク<br/>毎月3日 10:17（日本時間）"] -->|"scripts/finance cloudflare 前の月<br/>scripts/finance app-store 前の月"| D["ダッシュボードの months"]
  P["開発者がセッションで伝える<br/>Anthropic の額・CAC の時間・予算・年額のもの"] -->|"Claude が書き換える"| D
  P --> S["ダッシュボードの settings"]
```

- **数字はダッシュボードにだけ書く**。リポジトリのファイル・Issue・PR・コミット・コメント・ログに、金額を書かない。`scripts/finance` の出力は呼んだセッションの中だけで使い、ファイルに残さない（アップロードに使った JSON は、上げたらすぐ消す）
- 費用の増減を読んで判断する前に、pstack の `principle-explain-the-number` を読む
- Cloudflare: `scripts/finance cloudflare <YYYY-MM>`。額の数え方と呼ぶ口は、スクリプトに書いてある
- App Store: `scripts/finance app-store <YYYY-MM>`。式の正本は #591 の解決コメントで、読むレポートと数え方はスクリプトに書いてある。月末の人数・解約率・1人あたりの粗利・CAC は、ダッシュボードのページが月の行から出す
- 鍵は、クラウドの環境 `nu-tori-finance` にだけある `NU_TORI_CLOUDFLARE_BILLING_READ_TOKEN`（アカウントのトークンで `Billing Read` だけ）。アカウントの ID はトークンから引く。ほかの環境では `Not authenticated` で止まる。ほかに `NU_TORI_ASC_FINANCE_KEY_ID`・`NU_TORI_ASC_FINANCE_ISSUER_ID`・`NU_TORI_ASC_FINANCE_PRIVATE_KEY`（App Store Connect の役割 Finance のキー）と `NU_TORI_ASC_FINANCE_VENDOR_NUMBER`（販売レポートの `filter[vendorNumber]`。App Store Connect の「Payments and Financial Reports」の左上の番号）があり、`scripts/finance app-store` で使う
- 定期のタスクは「nu-tori のお金: 前の月の固定費とサブスクリプションの数字を書く」（`trig_01Mudhdy293FZCTT2AQ8Rff1`、環境 `nu-tori-finance`、毎回新しいセッション）。手順はタスクの指示に書いてあり、その月の行に Cloudflare の額とサブスクリプションの数字（`subscriptions_from`）があれば何もしない
- Anthropic の利用額は API で読めない（個人の組織で Admin API が使えない、#759）。開発者が Console の `nu-tori-production` の額を伝えたら、その月の行の `anthropic_usd` と `anthropic_from` を書く。CAC の時間（その月に人を得るのに使った時間）を伝えたら、`acquisition_hours` と `acquisition_hours_from` を書く。予算・年額のもの（Apple Developer の年会費、ドメイン）・始めた月・為替は `settings` の行の `value` と `from` を書き換える。ページに入力欄は作らない
- ダッシュボードの数字を書き換えるとき（どのセッションからでもよい）: ArtifactData で `datasets/months` か `datasets/settings` を読み、`source.url` の JSON を Artifact の read で取り、直した JSON をアップロードして（Artifact の publish に `url`・`file_path`・`asset: true`）、データセットの `source.url` と `updated` を書き換え、古い JSON を消す。ページ（`files/index.html`）を変えたら、`data/users/me` の `check` を読んで確かめる

## 見取り図

進み具合・版に入るもの・次に作る機能の順を、開発者がひと目で見るページ。非公開の Artifact「nu-tori 見取り図」（https://claude.ai/artifact/Kwk9snWsgaPHP2X81NCpzt ）に置く。何を出すかを決めた経緯は #1145。

```mermaid
flowchart LR
  I["scripts/issue-map issues<br/>nu-tori の Issue と PR"] --> SI["snapshot/issues"]
  S["list_sessions<br/>終わっていないセッション"] --> SS["snapshot/sessions"]
  L["scripts/issue-map ledger<br/>nu-tori-ops の仮説の Issue"] --> SL["snapshot/ledger"]
  D["開発者がページの ↑↓ を押す"] --> O["order/features"]
  SI & SS & SL & O --> P["ページ（scripts/issue-map.html）"]
```

- **正本は Issue のまま**。ページは GitHub を直接読めないので、ページのデータ（Artifact の db）に、セッションが読んだ時点の写しを書く。ページの HTML にはデータを埋め込まない
- **次に作る機能の順は、`order/features` の `numbers` にある**。開発者がページで入れ替え、ページが書く。次に作る機能を知りたいときは、ArtifactData の get で読む。順に無い候補は、ページでは番号順で後ろに並ぶ
- **台帳の中身（仮説の題・結果・数字）は、`snapshot/ledger` にだけ写す**。nu-tori の Issue・PR・コミットには書かない（決まりは `docs/agents/ops.md`）
- セッションの一覧には、ほかのリポジトリや個人的な題のセッションが混ざる。ページに書くのは Issue の番号だけにする

### 更新する

毎朝、定期のタスクが更新する。開発者に「見取り図を更新して」と言われたときは、同じ手順をそのセッションで行う。

1. Issue: `scripts/issue-map issues > <スクラッチパッド>/issues.json`
2. セッション: `list_sessions` で、`status_bucket` が `SESSION_STATUS_BUCKET_WORKING`・`SESSION_STATUS_BUCKET_BLOCKED`・`SESSION_STATUS_BUCKET_REVIEW_READY` のセッション（終わっていないセッション）を読み、名前が `#<番号>` で始まるものの番号を集める。`has_more` のあいだは次のページも読み、終わっていないセッションが1つも無いページが出たらやめる。`{"at": "<今の ISO 時刻>", "active": [<番号>, ...]}` を `sessions.json` に書く。`list_sessions` が無いセッション（定期のタスクが立てるセッション）は `sessions.json` を作らず、次の手順で `issues` だけを書く（`snapshot/sessions` は前の写しのまま残り、ページはその時刻を出す）。ページの終わっていないセッションの印は、開発者に言われて更新したときにだけ新しくなる
3. 台帳: Mac のセッションと、nu-tori-ops を source にしたセッション（`docs/agents/ops.md`）は、`scripts/issue-map ledger > <スクラッチパッド>/ledger.json`。読めないセッションは `ledger.json` を作らず、次の手順で `issues` と `sessions` だけを書く（`snapshot/ledger` は前の写しのまま残る）
4. ArtifactData の list で `snapshot` の文書の `version` を読み（`out_dir` を渡して中身を会話に出さない）、batch で、上で作った JSON の文書だけを `set` する（`collection` は `snapshot`、`doc_id` は `issues`・`sessions`・`ledger`、`file_path` に上の JSON、`if_version` に読んだ `version`。まだ無い文書には `if_version` を付けない）

定期のタスクは2つで、どちらも毎回新しいセッションで動く。

- 「nu-tori 見取り図: Issue とセッションを更新する」（`trig_011D5pwqPZy4VZnAKuzzfw1F`、環境 `nu-tori`、毎朝 5:43）。手順の 1・4
- 「nu-tori 見取り図: 集客の台帳を更新する」（`trig_015v4nKPHSL2YHQtBKcQwDKY`、環境 `nu-tori-discovery`、毎朝 5:47）。週の報告のタスクと同じく、nu-tori-ops を source にしたセッションで動く。スクリプトは公開の nu-tori にあるので、`git clone` で取り、その `scripts/issue-map ledger` を回して、手順の 3・4 を行う

**Why:** nu-tori のセッションは nu-tori-ops を読めず、nu-tori-ops を source にしたセッションは nu-tori の Issue を読めない（`docs/agents/ops.md`）ので、読める側がそれぞれ自分の文書だけを書く。GraphQL はクラウドのセッションから呼べないので、`scripts/issue-map` は REST だけで読む。

### ページを直す

`scripts/issue-map.html` を直したら、Artifact の publish に、上の URL を `url` に、ファイルを `file_path` に渡して載せ直す。`capabilities` は渡さない（渡さなければ、今の `db` と `user` を引き継ぐ）。データの形（`scripts/issue-map` の出力）を変えたら、ページと同じ PR で直し、載せ直したあとに上の手順で更新する。

## 流入の数を読む

見つけてもらう役（#738）が読む、検索・App Store・LP の流入の数と、Apple Ads の数。鍵は、クラウドの環境 `nu-tori-discovery` にだけ置く。`nu-tori`・`nu-tori-finance`・Mac には置かないので、ほかの場所で呼ぶと `Not authenticated` で止まる。流入のあと入れた人が使い始めたかは、同じ環境で「PostHog を読む」のとおりに読む。Search Console・App Store Connect・Cloudflare の鍵を作り直すとき、申し込みが止まったときは、開発者に `scripts/discovery-analytics-wizard` を Mac で回すよう頼む。調べた経緯は `docs/research/search-console-agent-access.md`・`docs/research/app-store-connect-analytics.md`・`docs/research/cloudflare-web-analytics.md`・`docs/research/apple-ads-agent-access.md`。

- **数字は公開のリポジトリに書かない**。読んだ件数・率・順位・検索語・キーワードの人気度は、ファイル・Issue・PR・コミット・コメントに書かず、週の報告は `nu-tori-ops` に置く。リポジトリに書くのは、読めたか、何行返ったか、断られた理由まで
- 数の増減を読んで判断する前に、pstack の `principle-explain-the-number` を読む
- Search Console: `scripts/search-console sites`（サービスアカウントが見られるプロパティ。権限の確かめに使う）、`scripts/search-console query '<JSON>'`（`sc-domain:nu-tori.app` の Search Analytics。JSON は `startDate`・`endDate`・`dimensions`・`rowLimit` などの本文のまま）。数は2〜3日遅れ、`"dataState":"all"` で固まる前の日も入る。検索語は、少ない件数の語が人を指しうるので、報告にも件数の多い語と集計までを書く
  - 鍵: `NU_TORI_GSC_SERVICE_ACCOUNT_KEY`（サービスアカウントの JSON 鍵を base64 の1行にしたもの）。サービスアカウントは Search Console の `nu-tori.app` に Permission `Restricted` で足してあり、スクリプトは `webmasters.readonly` だけを求める
- App Store Connect: 表示回数・プロダクトページの閲覧・流入元は、Analytics Reports の App Store Discovery and Engagement のレポートの TSV で読む。たどり方:
  1. `scripts/app-store-connect get '/v1/apps/6816842705/analyticsReportRequests' --analytics`（`accessType` が `ONGOING` の申し込みの ID）
  2. `get '/v1/analyticsReportRequests/<申し込み>/reports?filter[name]=App Store Discovery and Engagement Detailed' --analytics`（どのサイト・アプリから来たかの `Source Info` は Detailed にだけある。Detailed は5人に満たない行を省く）
  3. `get '/v1/analyticsReports/<レポート>/instances?filter[granularity]=DAILY' --analytics`（`WEEKLY`・`MONTHLY` もある）
  4. `get '/v1/analyticsReportInstances/<instance>/segments' --analytics` で segment の ID を知り、`scripts/app-store-connect segment <segment>` で TSV を出す
  - 数え方: 表示回数は `Event` が `Impression` の `Counts`、プロダクトページの閲覧は `Event` が `Page view` で `Page Type` が `Product page` の `Counts`、流入元は `Source Type`
  - segment の一覧が返す `url` は署名つきなので、公開の場所に貼らない。`segment` が落とす先のホストが違うと言って止まったら、返ったホストを確かめてスクリプトを直す
  - 申し込みは、長く読まないと `stoppedDueToInactivity` になり、Admin のキーで出し直すまでレポートが増えない。見つけたら開発者にウィザードの5の段を頼む
  - 鍵: `NU_TORI_ASC_SALES_KEY_ID`・`NU_TORI_ASC_SALES_ISSUER_ID`・`NU_TORI_ASC_SALES_PRIVATE_KEY`（チームのキーで役割 Sales and Reports。`.p8` を base64 の1行に）。この役割は販売レポート（お金の数字）も読めるので、スクリプトは Analytics Reports の口のほかへは送らない
- Cloudflare: `scripts/cloudflare web-analytics [何日前から]`（既定 7、93 まで）。`nu-tori.app` のボットでない読み込みを、日・ページのパス・参照元のホストとパスごとに、ページビュー（`count`）と、ほかのサイトか直接来た訪問（`sum.visits`）で返す。クエリ文字列（UTM）は取れない。データセットは Beta なので、名前や次元が変わったら問い合わせを直す
  - 鍵: `NU_TORI_CLOUDFLARE_ANALYTICS_READ_TOKEN`（アカウントのトークンで `Account Analytics Read` だけ）。アカウントの ID はトークンから引く。Workers Logs を読めるサーバーの `NU_TORI_CLOUDFLARE_READ_TOKEN` は、この環境に置かない
- Apple Ads: キーワードの人気度（1〜5）、推奨キーワード、広告の表示・タップ・インストール・費用は、`scripts/apple-ads` で読む（Apple Ads Platform API）。費用（金額）は、読んだセッションの中で使うだけにし、ops の週の報告にもダッシュボードにも書かない。開発者に Apple Ads の画面を開いてもらうのは、スクリプトが鍵の無いこと以外の理由で止まったときにする
  - `scripts/apple-ads get /v1/acls`（読める広告アカウントと役割。権限の確かめに使う）、`scripts/apple-ads query '<パス>' '<JSON>'`（人気度は `/v1/insights/apps/search-term-popularity/query`、推奨キーワードは `/v1/suggestions/keywords/query`、レポートは `/v1/reports/apps/{campaigns|adgroups|keywords|searchterms}/query`。JSON の形は https://developer.apple.com/documentation/apple-ads-platform-api からたどるその口のページ）
  - 読む口だけを送る。予算・入札・停止・推奨の適用は、開発者が画面で決める
  - 鍵: `NU_TORI_APPLE_ADS_CLIENT_ID`・`NU_TORI_APPLE_ADS_TEAM_ID`・`NU_TORI_APPLE_ADS_KEY_ID`・`NU_TORI_APPLE_ADS_PRIVATE_KEY`（ES256 の秘密鍵の PEM を base64 の1行に）。API ユーザーの役割は API Account Read Only。環境 `nu-tori-discovery` で `Not authenticated` で止まったら、開発者に #1154 の手順を頼む

## 本番の知らせを Issue にする

`.github/workflows/production-alerts.yml` が毎時 17 分に `scripts/production-alerts sentry` を回し、本番（`environment:production`）の Sentry の、新しい・急に増えた・再発した課題を、`needs-triage` と `bug` の Issue にしてロックする。エージェントは `/triage` で拾い、中身は `scripts/sentry` で読む。調べた経緯は `docs/research/alerts-to-issues.md`。

- Issue の題は `Sentry <短い ID>: <例外の型> in <関数>`。本文に載せるのは、短い ID・状態・型・関数・版・OS・件数と利用者の数・最初と最後の発生・Sentry の URL だけで、スクリプトはこれらの欄だけを Sentry から取る。例外のメッセージ（Sentry の課題の題）は取らない
- 本文の印 `<!-- sentry-issue: <短い ID> -->` で同じ課題の Issue を探し、`<!-- sentry-state: <状態> -->` で最後に知らせた状態を覚える。状態が変わったら、開いた Issue にはコメントを足し、閉じた Issue しか無ければ前の Issue を指して新しく作る。状態が同じなら何もしないので、Issue を閉じたあとに直す前の版から起き続けても立て直さない。ワークフローが作った開いた Issue のロックが抜けていたら、次の回でロックする。印は、ワークフローと、リポジトリの持ち主・メンバー・コラボレーターが書いたものだけを信じる
- Issue が完了（completed）で閉じたら、ワークフローが `scripts/production-alerts resolve <Issue の番号>` を回し、Sentry の課題を解決にして、閉じた Issue に `<!-- sentry-state: resolved -->` の印を付けたコメントを足す。印があるので、解決のあとの再発（regressed）は前と違う状態になり、前の Issue を指す新しい Issue になる。閉じたときの回が落ちたり捨てられたりした分は、毎時の回が、閉じてから7日以内で最後の状態の印が `resolved` でない Issue から拾う
  - 解決の種類はプロジェクトで分ける。`nu-tori-ios` は次の版で解決（古い版からの発生は再発にしない。直した版が App Store に届くまで古い版で起き続けるため）。`nu-tori-server` はすぐ解決（デプロイで全員が新しい版になり、イベントに版を付けていないため）。ほかのプロジェクトの課題は、種類を決めるまで解決にしない（閉じたときの回は止まり、毎時の回は飛ばして知らせを続ける）
  - 予定なし・重複で閉じた Issue と、印を信じられない Issue では Sentry に触らない。Sentry ですでに解決済みの課題は印だけを付け、アーカイブ済みの課題と、消えた・統合された課題には何もしない。Issue を開き直しても、解決は取り消さない
- 1回に書くのは5件まで（作る・コメントする・閉じた Issue の課題を解決にして印を付ける。何もしなかった Issue は数えない）。残りは次の回で拾う
- スクリプトとワークフローを直すときは、pstack の `principle-make-operations-idempotent` を読む。上の印と状態は、途中で止まった回や回し直しがあっても、同じ課題を同じ Issue に収めるための仕組み
- 秘密の値は Sentry の読むだけのトークン `NU_TORI_SENTRY_READ_TOKEN` と、課題を解決にするトークン `NU_TORI_SENTRY_RESOLVE_TOKEN` で、main からだけ使える Environment `production-alerts` に置く。Issue は `GITHUB_TOKEN` で書く
  - 解決のトークンは、個人のトークンでスコープ `event:read`・`event:write`・`org:read`・`project:read`。スクリプトは解決する呼び出しにだけ渡し、読む呼び出しは読むだけのトークンで呼ぶ。エージェントの環境と Mac には置かない（エージェントが Sentry に書かないため）
  - 解決のトークンが無いと、毎時の回は解決を飛ばして知らせだけを続け、閉じたときの回は止まる
- Mac で確かめるときは `scripts/production-alerts sentry --dry-run` か `scripts/production-alerts resolve <Issue の番号> --dry-run`。GitHub と Sentry に書かず、作る Issue の題とコメントする先と、解決にする課題だけを出す
- 公開のリポジトリでは、60 日動きが無いと定期実行が止まる。止まったら Actions の画面で入れ直す

## 検証スキルの地図の見回り

定期のタスク「検証スキルの地図の見直し（server・ios）」（`trig_016f9v8n4RY8tAvnDHdjqYdj`、毎週水曜 5:00〈日本時間〉、毎回新しいセッション）が、pstack の `maintain-verification-skill` で `verify-server` と `verify-ios` の地図（`features/`）を見直す。手順はタスクの指示にある。

- `verify-server` は、クラウドのセッションで実際に立てて入口を通す
- `verify-ios` は、クラウドにシミュレーターが無いので、main の最新の `ios-ui-test.yml` の回の結果と、地図の行とテスト・実装の読み合わせで見る。手で動かす行は回せず、報告に場面の名前を挙げ、Mac のセッションで回す
- 地図を直すとき（結果が changed）は、新しいブランチで PR を1つ出し、`docs/agents/review.md` で変更にかかるものを通す。見張らず、merge もしない。製品の不具合は直さず Issue にする
- タスクの指示を変えたら、ここも直す

## `nu-tori.app` からメールを送る

`nu-tori.app` のメールは Google Workspace で受けて送る（#649 の「メールの窓口」。DNS の値と理由は #651 の解決コメント）。DNS は Cloudflare のダッシュボードで手で置き、リポジトリには宣言を持たない。

- `@nu-tori.app` を差出人にして送る道具（メルマガ、自動返信、Worker からのメールなど）を足すときは、同じ作業で、その道具を SPF と DKIM に足す
  - SPF: `v=spf1` で始まる TXT レコードは1つだけにし（2つあると SPF が失敗する）、そのレコードに道具の `include:` を書き足す。中で DNS を引くのは 10 回まで
  - DKIM: 道具が示す `<セレクタ>._domainkey` のレコードを新しく置く。Google の `google._domainkey` には触らない
- 足し忘れは DNS の値からは分からず、受け取った側で DMARC に通らなくなって初めて出る。報告は、その道具で実際に送った日（UTC）の分が、翌日に届く。道具を足したら、その道具で1通送り、届いたころに `scripts/cloudflare dmarc` でその送り元の行が SPF・DKIM・DMARC に通っているかを読む。道具を足した PR の merge より後の作業になるので、確かめる Issue を `ready-for-agent` で作り、PR の本文から指す

## CI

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

## ウィザード

- 段を書くときは、pstack の `principle-make-operations-idempotent` を読む
- `/wizard` で作るウィザードは macOS の bash 3.2 で動く。日本語の文字のすぐ前の変数は `${name}` で囲む（bash 3.2 は、続く多バイト文字を変数の名前に含めて unbound variable で止まる）。書いたら `grep -nP '\$[A-Za-z_]\w*[^\x00-\x7F]' <ウィザード>` が0件になることを確かめる
- コミットするウィザードは `scripts/check` の ShellCheck にかかる。ひな形のライブラリ（`STAGES` の印より上）は直さず、シバンの次の行に `# shellcheck disable=SC1087,SC2329` を置く。どちらもライブラリの分で、SC1087 は `$e[` を配列と見る誤り、SC2329 は段で使わない helper。段に出た指摘は直す
- ひな形の `set_secret` はリポジトリの秘密の値だけを置く。GitHub Actions の Environment の秘密の値（ADR-0010）は、段の中で `gh secret set <名前> --env <Environment> --repo gn-t-k/nu-tori` で置く
