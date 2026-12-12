# nu-tori

## エージェントスキル

### Issue管理

Issueはこのリポジトリ（gn-t-k/nu-tori）のGitHub Issuesで管理する。Issue を作る・読む・探す・閉じるとき、`/research` の調べものを終えるとき、作業を先送りするとき、Issue に iOS の版を付けるときは、`docs/agents/issue-tracker.md` を読む。

### triageラベル

状態のラベル（`needs-triage`、`ready-for-agent`、`ready-for-human`、`wontfix`）と、種類のラベルを使う。詳細は `docs/agents/triage-labels.md` を参照。

### ドメインドキュメント

機能や概念をコード・Issue・文書から探す前、概念に名前を付けるとき（Issue・テスト名など）、ADR を書くときは、`docs/agents/domain.md` を読む。

### デザイン

UI を実装・変更するときは、リポジトリ直下の `DESIGN.md`（見た目のトークンとガードレール）があれば従う。従えないところは `DESIGN.md` に例外を書かず、従えないコードに理由をコメントで書く。`docs/ui-design/` は凍結済みの設計記録で、読むときは `docs/agents/decisions.md` を読む。

### 機能を作る

機能も不具合の直しも、pstack の poteto-mode の playbook（Feature、Bug fix など）で、1つの担当が実装して PR を出す。仕様は Issue に書くが、実装のチケットには分けない。大きいときは、それぞれ main に入れられる小さな PR を順に積む。mattpocock/skills は、開発者が呼んだときと、pstack に無い考え方（`writing-for-agents`、`codebase-design`、`domain-modeling` など）が要るときだけ使う（2026-12-12 に開発者が決めた）。

### PR の前に

PR を出す前と PR に push する前は、`docs/agents/review.md`（変更に何がかかるかと、照合と確かめの回し方）を読む。新しいモジュールやインターフェースの継ぎ目を開発者に確かめる前は、`docs/agents/review.md` の「設計の照合」を読む。

### 進め方

- ユーザーへの返事と、リポジトリに置く文書は日本語で書く
- 開発者への説明と質問は、ゴールと、選ぶとどうなるかから平易に話す。仕組みの内部（文書どうしの食い違い、commit status などの用語）は、聞かれたら話す
- 開発者に聞くことは、大事な順に1問ずつ聞く。答えを待たずに進められるものは、聞いているあいだに進める
- 手作業（購入のテスト、実機の確認など）の手順を開発者に出す前に、Issue と親 Issue のコメント、過去のセッション、本番のログで、もう済んでいないか探す。記録が無ければ、手順を並べる前に「やったか、結果はどうだったか」を1問で聞く
- 比べるものや流れは、表より図で見せる
- 選択肢を尋ねるときは、今の形と、具体の場面（どの操作で何が起きるか）と、変えたあとの形（フォルダの木・型・表）を見せる。`GLOSSARY.md` に無い語は、使う前に一言で定義する
- UI や振る舞いの選択肢を尋ねるときは、見比べられる試作を先に作る（pstack の poteto-mode の Prototype の playbook）
- 手元のマシン（Mac）で作業を終えたら、自分が作ったもの（worktree、ビルドの置き場、確かめの回のフォルダ、シミュレーター、一時ファイル）のうち、開発者に見てほしいもの以外を消す。見てほしいものは PR かチャットに貼ってから消す。Mac での消し方は `docs/agents/ios-mac.md`。Mac のストレージがエージェントの残したもので埋まったため（2026-12-12 に開発者が決めた）
- 試作を作る・探すときは、`docs/agents/decisions.md` の「試作の置き場」を読む
- 工程のゲートや引き継ぎなどの大きな確認をするときは、`docs/agents/gate-review.md` を読む
- 機能がどこにあり、ユーザーがどうたどり着くかを知りたいときは、`verify-<アプリ>` の地図の索引（`.agents/skills/verify-<アプリ>/features/README.md`）を読む
- 次の場面では、pstack の原則を読む。Skill ツールでは呼べないので、`~/.claude/plugins/cache/cursor-plugins/pstack/<一番新しい版>/` か、無ければ `~/.cursor/plugins/` の下で `.cursor-plugin/plugin.json` の `version` が一番新しいものの `skills/<名前>/SKILL.md` を読む。どちらにも無いとき（Codex など）は `https://raw.githubusercontent.com/cursor/plugins/main/pstack/skills/<名前>/SKILL.md` を読む
  - 「確かめた」と書く前に、`principle-prove-it-works` を読む
  - 同じ編集や確かめを3回以上するときは、`principle-build-the-lever` を読む
  - 大きな出力（スクリーンショットの束、長いログ）を読むときは、`principle-guard-the-context-window` を読む
  - 移行・一括置換・複数コミットの作業では、`principle-sequence-verifiable-units` を読む
  - 同じ確かめで2回直しても落ちるときは、`principle-attack-the-premise` を読む

### 情報の置き場

決定・用語・見た目・働き方を文書に書く・直す・消すとき、実装した PR を出すとき、今の決定をどこから読むか決めるとき、決定チケットを解決するとき、記録や Issue・PR が指す `AGENTS.md` の節やその中の記述が見つからないときは、`docs/agents/decisions.md` を読む。`AGENTS.md` と、そこから指す `docs/agents/` の文書に書いた働き方は、それを決めた解決コメントや ADR より正とする。働き方を変える決定は、解決コメントに書くのとあわせてこれらを直す。

### リポジトリ全体の決定

- アプリは `ios/`、サーバーは `server/`、`nu-tori.app` のページは `site/` に置く（モノレポ）。`ios/`・`server/`・`site/` のファイルを読み書きする前に、そのディレクトリの `AGENTS.md` を読む
- 確かめる手順の入口は `scripts/check` の1本にし（対象と引数は `scripts/check --help`）、エージェントも人も CI も同じものを呼ぶ。エージェントは、変えたらコミットの前に `scripts/check --fix` を回し、0 で終わるまで直す。数分かかるときは Bash の `run_in_background` で回し、その終わりの知らせ1つを待って結果を読む（前景の `until`・`sleep` では待たない。止めるときは PID を確かめて `kill <PID>` で止める）。check の終わりの知らせを待つあいだに、クラウドのセッションの Stop hook が未コミット・未 push を言ってきても、コミットせずに「check 待ち」と返して止まる（hook は2回目の Stop では黙る）
- スキル・サブエージェントの定義、hook・許可のルール・MCP の設定を足す・直すときは、`docs/agents/agent-config.md` を読む
- サブエージェントを立てるとき（worktree で立てるときを含む）、worktree やセッションを並べるとき、子のセッションの様子を読むときは、`docs/agents/agent-orchestration.md` を読む
- App Store Connect に掲載情報（文言・審査へのメモ・スクリーンショット）を写すときは、`docs/agents/app-store-listing-sync.md` を読む
- `/wizard` でウィザードを書くときは、`docs/agents/wizard.md` を読む
- CI の設定を足す・直すとき、main でだけ落ちたときは、`docs/agents/ci.md` を読む
- 見取り図（進み具合・版・機能の順を見るページ）を更新する・直すとき、次に作る機能の順を読むときは、`docs/agents/issue-map.md` を読む
- 本番の知らせを Issue にする仕組み（`production-alerts`）に触るときは、`docs/agents/production-alerts.md` を読む
- `@nu-tori.app` からメールを送る道具を足すときは、`docs/agents/email-sending.md` を読む
- LLM の評価（`server/evals/`）を回すとき（鍵が無くて止まったときを含む）は、`docs/agents/server-llm.md` の「鍵と提供元」を読む
- 外のサービスを読むときは、目的に合う文書を読む
  - Sentry: `docs/agents/read-sentry.md`
  - App Store Connect（Xcode Cloud・TestFlight のビルドとフィードバック）: `docs/agents/read-app-store-connect.md`
  - Cloudflare（サーバーのログと数、DMARC、評価の写真）: `docs/agents/read-cloudflare.md`
  - PostHog: `docs/agents/read-posthog.md`
  - お金の数字（固定費・予算）を読む・書く: `docs/agents/read-finance.md`
  - 流入の数（Search Console・App Store・LP・Apple Ads）: `docs/agents/read-discovery.md`
- 依存と道具（Swift・Node・pnpm など）の版を上げるとき、依存の PR とその落ちた Issue を扱うとき、依存の更新で壊れた本番を戻すときは、`docs/agents/dependencies.md` を読む
- 環境は本番と開発用の2つ。TestFlight と App Store の版は本番に、デバッグビルドは開発用につなぐ。DB、写真の置き場、LLM の API キー、Sign in with Apple の鍵は環境ごとに分け、開発用の LLM のキーには低い費用の上限をかける。Workers AI は、呼ぶときに環境ごとの AI Gateway を通し、開発用のゲートウェイに低い支出の上限をかける
- 計算・判定・検証の決めごと（ドメイン知識）の正本は、既定でサーバーのドメイン層に置く。見た目の決めごと（`DESIGN.md`）と、ヘルスケアとの対応づけのような端末の入出力の変換は、ドメイン知識に含めない。端末に置くのは、サーバーに置くと次のどれかでユーザーが不利益を被るものだけにする（今の一覧は `ios/AGENTS.md`）
  1. 電波がないと、自分の操作の結果が見えない
  2. 操作についてくる速さが要る
  3. アプリが開かれていないとき、または電波がないときにも動く必要がある
- 観測の道具（分け方は ADR-0017）のどれにも、記録の中身（写真、文章、料理と材料の名前、発言の本文、体重・体脂肪率・kcal・栄養の値）を送らず、PostHog に送る数値は数・率・差・所要時間・旗だけにする。観測は申告を待たずに気づくためのもので、人の声は TestFlight のフィードバックと問い合わせで受ける
- 本番で障害・鍵の漏れ・個人情報の漏えいが起きたとき、費用の知らせが来たとき、アカウントを手で止めるとき、テストユーザーを足す・外すとき（アカウントを削除した人から無料体験の問い合わせが来たときを含む）、秘密の値を足すときは、`docs/agents/production-incidents.md` を読む
- 集めるもの、送り先、使い道、残る期間を変えるとき、公開のページ（`site/`）を書く・直すときは、`docs/agents/privacy.md` を読む
- LP や App Store の掲載情報の文言・キーワード・訴求の順を決めるときは、`docs/agents/marketing.md` を読む
- 端末とサーバーの両方に置く決めごと（栄養の合計の数え方、日と週の区切り、受け付ける値の範囲）を書く・直すときは、`docs/agents/shared-rules.md` を読む
- 同期（端末の送り待ちとキャッシュ、サーバーの帳簿、`/v1/sync/*` の API）に触るとき、記録の種類を足すときは、`docs/agents/sync.md` を読む
- DB の表（Durable Object と D1）の形を提案する・足す・変えるとき（表が増える・変わる仕様の `/to-spec` の前と、設計の見直しで表の案を出すときを含む）は、`docs/agents/table-design.md` を読む

### 公開リポジトリ

このリポジトリは公開して開発する（ADR-0010）。開発者自身の健康データ（ヘルスケアの書き出しなど）は、`.gitignore` したファイル（ルートの `.gitignore` が除く `*.local.js`。試作のフォルダの `data.local.js` など）にだけ置き、コミットにも Issue・PR・コメントにも書かない。開発者が良いと言ったものは除く。

gn-t-k/nu-tori-ops（非公開のリポジトリ）を読み書きするとき、そのことを公開の nu-tori（Issue の brief、PR の本文、コミット、文書）に書くときは、`docs/agents/ops.md` を読む。

### git

作業を終えたら、開発者に聞かずに PR を出す。コードでも文書でも設定でも同じで（`prototype/` に置く試作のブランチだけは除く）、Claude Code の既定の「頼まれるまで PR を作らない」より、この決まりを先にする。

コミット、PR の作成、ブランチの更新、GitHub の Issue と PR の操作をするときは `docs/agents/git.md` を読む。
