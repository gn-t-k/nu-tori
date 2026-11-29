# サブエージェントのモデルを、どこで、何を基準に決めるか

調査日: 2026-11-29
対象: Issue #1151「サブエージェントを Fable でなく Opus か Sonnet で走らせる」。発端は 2026-11-28 に、Fable のセッションがサブエージェントを7体（fork 1、照合のレビュー役 6）親と同じ Fable で立て、利用枠を使い切ったこと。Anthropic が作業ごとにどのモデルを勧めているか、Claude Code でサブエージェントのモデルを決める場所とその優先順、親のエージェントにモデルを選ばせる仕組みがあるか、利用枠と費用の面で何を勧めているかを、一次資料で集める。決定はしない（決めるのは開発者で、この文書は話し合いの材料）。

> **確認の方法と限界**
> - Anthropic の API の文書は platform.claude.com の Markdown 版（`<ページ>.md`）を読んだ: Choosing the right model、Models overview、Pricing、Optimizing for cost and intelligence、Claude Fable 5.1 と Fable 5.2 の概要（いずれも 2026-11-29）。
> - Claude Code の文書は code.claude.com/docs の Markdown 版を読んだ: Create custom subagents（sub-agents）、Model configuration、Settings、Settings reference、Environment variables、Costs、Best practices、Workflows、Agent teams、Tools reference、Hooks、Skills、Prompt caching、Advisor、Mods の reference（いずれも 2026-11-29）。
> - Anthropic の記事は、claude.com の blog「Choosing a Claude model and effort level in Claude Code」（2026-07-07）と、anthropic.com の engineering「How we built our multi-agent research system」（2025-06-13）を読んだ。
> - 本文で確かめた主張は「本文で確認」と書き、短い英語の原文を添える。本文から推し量ったものは「本文からの読み取り」、探しても記述が無かったものは「探したが記述なし」と書く。手元で見たものは「観察」と書く（このセッションの Agent ツールの説明文、`claude --version`、設定ファイルの項目の名前、`.claude/agents/*.md` の frontmatter）。
> - **何も設定を変えていない**。サブエージェントを立ててモデルが本当にどう決まるかは試していない（文書の約束だけで、動きの確かめは Issue #1151 の受け入れ条件に残る）。二次情報は使っていない。
> - 依頼のときの一覧は「Fable 5.1」だったが、文書では **Fable 5.2（`claude-fable-5-2`、2026-11-09 公開）が今の Fable で、Fable 5.1 は Legacy** になっている。両方の数字を載せる。

## 結論の要約

- **1. Anthropic の勧め: 既定は Opus 5.5。Fable は「Opus を上げても足りないとき」の上の段で、Sonnet は日々のコーディング、Haiku は大量・低遅延と単純なサブエージェント**（本文で確認）。API の文書は「Most workloads start with Claude Opus 5.5」とし、Fable 5.2 は「demanding reasoning and long-horizon agentic work, or when your evals on Claude Opus 5.5 at higher effort still fall short」に使う、と書く。モデルを変える前に **effort（同じモデルでの考える量）を動かすほうが良いことが多い**（"Tuning effort is often a better lever than switching models"）。Claude Code の文書は、Fable を「曖昧な問題（根本原因の調査、障害のデバッグ、設計の判断）」に向くとする。値段は Fable 5.2 が Opus 5.5 の2倍、Sonnet 5.5 の4倍（Fable 5.1 は 2.5倍・5倍）。測った例では、Opus 5.5 は SWE-bench Pro の部分集合で Fable 5.1 と同じくらい解き、解けた1問あたりの費用は約5分の1だった。
- **開発者の今のやり方との照合**（本文からの読み取り）: 「既定は Opus」「明確な作業は Sonnet」は指針と合う。ずれは3つ。
  1. **Fable の入口**: 指針は「明確でない作業」というより、「長く続く・難しい推論・Opus の高い effort でも足りない」を入口にし、その前に Opus の effort を上げる段を挟む。「議論の方向が妥当か評価する」は、Claude Code の文書の「architecture decisions」「ambiguous problems」に近いが、長くない作業なら advisor（Opus が要所だけ Fable に相談する仕組み）や Opus の `high`/`xhigh` という、より安い道が文書に並ぶ。
  2. **Haiku が無い**: 文書は単純なサブエージェント（ファイル集め、リンクの確かめ）に `model: haiku` を何度も勧める。
  3. **サブエージェントの扱い**: 指針は「サブエージェントは既定で親と同じモデル（か小さいもの）で、賢い答えは得られない（parallelism or a fresh pair of eyes ... but not a smarter answer）」とし、測った例では **Opus の親と Sonnet のサブエージェント**の組が、Opus だけと同じ点で約3分の1安く、**Fable を親にすると 19% 高く点はほぼ同じ**だった。照合のレビュー役を Fable で回す理由は、文書からは見つからない。
- **2. 決める場所は5つと、上書きの2つ**（本文で確認）。普段の優先順は「Agent ツールの呼び出しの `model`（エイリアスだけ） → 定義の frontmatter の `model`（`inherit` を含む） → 環境変数 `CLAUDE_CODE_SUBAGENT_MODEL` → 親のモデル」。`CLAUDE_CODE_SUBAGENT_MODEL_FORCE=1` を足すと、定義と呼び出しの `model` を無視して全部をその1つにする。mod の `agent.spawn` は呼び出しの `model` を置き換える。**fork は常に親のモデルで、どれでも変えられない**（FORCE でも変わらない）。組み込みの既定は、general-purpose と claude が順に従い（最後は親）、Plan は親（FORCE のときだけ変わる）、Explore は親だが **親が Fable なら購読・Console では Opus**。Workflow の `agent()` で台本が名指すモデルは「呼び出しの `model`」と同じ扱い。
- **リポジトリの設定だけで既定を決められるか: 決められる。ただし範囲に穴がある**（本文で確認、穴は本文からの読み取り）。`.claude/settings.json` の `env` に `CLAUDE_CODE_SUBAGENT_MODEL` を置けば、モデルを持たないサブエージェント（general-purpose、`model` の無い定義、Workflow の名指しの無い agent、チームの仲間）の既定になる。モデルの選択の変数は「safe」とされ、プロジェクトの設定からも起動時に効く。効かないもの: **fork**、**Explore と Plan**（FORCE なしのとき）、**立てる側が呼び出しで `model` を渡したとき**、**定義に `model` があるとき**。さらに、Claude Code のクラウドの「プロジェクトのスレッド」と、リポジトリが複数のクラウドのセッションでは、リポジトリの `.claude/settings.json` の `env` は読まれない。Codex は読まない。fork を止めるのも `.claude/settings.json` でできる（`permissions.deny` に `"Agent(fork)"`、または `env` に `CLAUDE_CODE_FORK_SUBAGENT=0`）。
- **3. 親にその場で選ばせる仕組み**: Agent ツールに `model` の引数はあり、文書も「Claude can pass」と書く（本文で確認）。しかし **親がどう選ぶべきかの基準は、Claude Code の文書にも Agent ツールの説明文にも無い**（探したが記述なし／観察）。逆に、人が決めるよう勧める記述は多い: 定義に `model` を書く、Workflow は「小さいモデルを使うよう頼む」、ブログは「作業ごとでなく、作業の種類に合わせた普段の好みとして決める」、マルチエージェントの記事は「**エージェントは作業に見合う量を判断するのが苦手なので、目安をプロンプトに埋め込んだ**」。Best practices は「たいていは Claude に決めさせる」が「必ずそうしたいことは決定的な仕組み（設定・hook）にする」と分ける。
- **4. 利用枠・費用**（本文で確認）: Anthropic のデータで、エージェントはチャットの約4倍、マルチエージェントは約15倍のトークンを使う（2025年の記事）。エージェントチームは plan モードで約7倍。サブエージェントの要求は親と同じ枠を減らす。fork は親のプロンプトキャッシュを読むので、同じ文脈が要るなら新しいサブエージェントより安い。**Fable は、プランと席の種類によっては、枠でなく usage credits（追加のクレジット）に請求される**。費用は1トークンでなく「仕上がった1件あたり」で比べ、Haiku は確かめられる出力の大量の作業から試すよう勧める。

## 問い1: Anthropic はどの作業にどのモデルを勧めているか

### モデルと作業の対応（API の文書）

| モデル | Anthropic の書き方 | 例に挙がる作業 | 確かさ | 出典 |
|---|---|---|---|---|
| Fable 5.2 | "The highest available capability"、"For demanding reasoning and long-horizon agentic work" | "Agent sessions that run for hours, multistep deep research, analysis carried through to a finished document, spreadsheet, or deck" | 本文で確認 | P1、P2 |
| Opus 5.5 | "Complex agentic coding and enterprise work"、"For long-running agentic coding and knowledge work"。**"Most workloads start with Claude Opus 5.5."** | "Multihour autonomous coding agents, large-scale refactoring, complex systems engineering, vision-heavy workflows, computer use" | 本文で確認 | P1、P2 |
| Sonnet 5.5 | "Speed and capability for everyday coding, agent, and enterprise workloads"、"The best combination of speed and intelligence" | "Code generation, data analysis, content creation, visual understanding, agentic tool use" | 本文で確認 | P1、P2 |
| Haiku 5.5 | "The lowest latency and price"、"For high-volume, latency-sensitive tasks such as classification, extraction, and routing" | "Real-time applications, high-volume intelligent processing, cost-sensitive deployments needing strong reasoning, **subagent tasks**" | 本文で確認 | P1、P2 |

選び方の手順（本文で確認、P1・P4）:

```mermaid
flowchart TD
  A[作業] --> B{大量・低遅延で<br>出力を確かめられる?}
  B -- はい --> H[Haiku 5.5 から試す]
  B -- いいえ --> O[Opus 5.5 を既定の effort で]
  O --> C{質が足りない?}
  C -- 足りる・費用が高い --> L[effort を下げる / Sonnet 5.5 を試す]
  C -- 足りない --> E[Opus の effort を上げる<br>high / xhigh / max]
  E --> F{それでも足りない<br>難しい推論・長い作業?}
  F -- はい --> FA[Fable 5.2]
```

- 「Option 2: Start capability-first」の手順は、Opus 5.5 で作り、effort を下げるかモデルを下げて効率を上げ、"If your evals at `xhigh` or `max` effort still fall short on demanding reasoning or long-horizon agentic work, move to Claude Fable 5.2" とする（本文で確認、P1）。
- "Tuning effort is often a better lever than switching models."（本文で確認、P1）
- "Compare models on cost per completed task, not per token"、"For most agent workloads, start with Claude Opus 5.5 at its default effort (`medium`)."（本文で確認、P4）
- 費用の測った例（P4、本文で確認）:
  - SWE-bench Pro の部分集合で、Opus 5.5（`medium`）は 92.8% を解き 1問 $0.22。Fable 5.1（`high`）は 92.3% で $1.19。文書は "it matched Claude Fable 5.1 at its default, inside run-to-run noise, for about a fifth of the cost per solved task" とまとめる。
  - Sonnet 5.5（`high`）は 87.6% で $0.11、Opus 5.5（`low`）は 87.4% で $0.12。
  - DeepResearch Bench II では、Fable 5.2 は Sonnet 5.5 の 4.3倍の費用で "no measurable gain in score"、Opus 5.5 の 2.9倍で点は 1.9 低い。
  - 文書は「最も高いモデル」は割に合う作業の尾（難しい1割）で効くとし、"Price the tail of your workload, not the median" と書く。

### Claude Code の文書での位置づけ

| 主張 | 確かさ | 出典 |
|---|---|---|
| エイリアスの説明: `fable` は "for your hardest and longest-running tasks"、`opus` は "for complex reasoning tasks"、`sonnet` は "for daily coding tasks"、`haiku` は "for simple tasks" | 本文で確認 | C2 |
| Fable は "suited to tasks larger than a single sitting"。向く作業として "**Hand it ambiguous problems**: root-cause investigations, outage debugging, and architecture decisions are where the extra investigation and verification pay off." と "Size up larger tasks" | 本文で確認 | C2 |
| "No Fable model is the account-type default on any plan or provider."。Pro・Max・Team・Enterprise・API の既定は Opus 5.5 | 本文で確認 | C2 |
| "the default Opus 5.5 handles most coding well and Sonnet costs less on routine work. ... Haiku is a good fit for subagents doing simple jobs." | 本文で確認 | C7 |
| "Sonnet handles most coding tasks well and costs less than Opus. Reserve Opus for complex architectural decisions or multi-step reasoning." "For simple subagent tasks, specify `model: haiku`" | 本文で確認 | C6 |
| ブログ: "Choose smaller models for more routine tasks and larger models for more complex or ambiguous tasks." Fable は「専門家（specialist）」、Opus は「熟練者（expert）」、Sonnet は「優れたジェネラリスト」。Fable は "It also costs the most per token, which is the other reason to save it for the work that needs it." | 本文で確認 | B1 |
| ブログ: 「知識が足りなかった（もっと賢いモデルが要る）」と「頑張りが足りなかった（effort を上げる）」を分けて考える。"If Claude has all the pertinent context, clearly tried, and still got it wrong, that's a signal to pick a more capable model." | 本文で確認 | B1 |

### Fable 5.1 と 5.2

| 項目 | Fable 5.2 | Fable 5.1 | 出典 |
|---|---|---|---|
| 状態 | Latest（2026-11-09 公開） | **Legacy**（2026-09-01 公開）。"you should consider migrating to Claude Fable 5.2" | P2、P5、P6 |
| 値段（入力 / 出力、MTok あたり） | $8 / $40 | $10 / $50 | P3 |
| 既定の effort（API） | `high` | `high` | P2、P5 |
| 速さ（相対） | "Moderate"（Opus 5.5 と同じ。Sonnet は Fast、Haiku は Fastest） | — | P2 |
| Claude Code の `fable` エイリアス | v2.1.321 から 5.2 を指す。v2.1.257〜v2.1.320 は 5.1 | | C2 |

- 手元の Claude Code は v2.1.318 だった（観察）。上の表から、この版では `fable` は Fable 5.1 を指すとみられる（本文からの読み取り）。

### 値段の比（API の定価、MTok あたり、2026-11-29）

| モデル | 入力 | 出力 | キャッシュ読み | 5分のキャッシュ書き | 入出力の比（Sonnet 5.5 を1） |
|---|---|---|---|---|---|
| Fable 5.2 | $8 | $40 | $0.20 | $10 | 4 |
| Fable 5.1（Legacy） | $10 | $50 | $0.25 | $12.50 | 5 |
| Opus 5.5 | $4 | $20 | $0.20 | $5 | 2 |
| Sonnet 5.5 | $2 | $10 | $0.10 | $2.50 | 1 |
| Haiku 5.5（プロンプト10万トークン以下） | $0.10 | $0.50 | $0.01 | $0.125 | 0.05 |
| Haiku 5.5（10万トークン超） | $0.50 | $2.50 | $0.05 | $0.625 | 0.25 |

出典 P3（本文で確認）。キャッシュ読みは、Fable 5.2・5.1 が入力の 0.025倍、Opus 5.5・Sonnet 5.5 が 0.05倍、ほかは 0.1倍。**Fable 5.2 と Opus 5.5 は、キャッシュ読みの単価が同じ $0.20**。Claude Code を購読で使うときはトークン単価で払わず枠を減らすが、枠の減り方とトークン単価の関係は文書に書かれていない（探したが記述なし）。

## 問い2: Claude Code でサブエージェントのモデルを決める場所と優先順

### 優先順

```mermaid
flowchart TD
  S[サブエージェントを立てる] --> FK{fork か?}
  FK -- はい --> P0[親のモデル<br>どの設定でも変わらない]
  FK -- いいえ --> FO{CLAUDE_CODE_SUBAGENT_MODEL_FORCE=1?}
  FO -- はい --> V{CLAUDE_CODE_SUBAGENT_MODEL がある?}
  V -- はい --> FV[その変数のモデル<br>定義と呼び出しの model は無視]
  V -- いいえ --> P1[親のモデル<br>Explore だけ組み込みの規則]
  FO -- いいえ --> M{mod の agent.spawn が<br>model を決めた?}
  M -- はい --> MM[mod のモデル]
  M -- いいえ --> I{Agent ツールの呼び出しに<br>model がある?}
  I -- はい --> IM[呼び出しのモデル]
  I -- いいえ --> D{定義に model がある?}
  D -- はい --> DM[定義のモデル<br>inherit なら親]
  D -- いいえ --> B{Explore / Plan?}
  B -- はい --> BI[組み込みの規則<br>下の表]
  B -- いいえ --> E{CLAUDE_CODE_SUBAGENT_MODEL がある?}
  E -- はい --> EM[変数のモデル]
  E -- いいえ --> PM[親のモデル]
```

本文で確認（C1）: "When more than one source sets a model, Claude Code uses the first in this order: 1. The per-invocation `model` parameter ... 2. The `model` field in the subagent's definition, including `inherit` 3. The `CLAUDE_CODE_SUBAGENT_MODEL` environment variable 4. The main conversation's model, or the spawning subagent's model for a nested subagent"。mod は "If an installed mod sets a model in its `agent.spawn` hook, Claude Code uses that model in place of the per-invocation parameter."。図の mod の位置と FORCE との前後は、文書に順の明記が無いので本文からの読み取り。

### 決める場所の一覧

| 場所 | 取りうる値・効き方 | リポジトリに置けるか | 確かさ | 出典 |
|---|---|---|---|---|
| Agent ツールの呼び出しの `model` | エイリアスだけ（"takes a model alias, not a full model ID or `inherit`"）。このセッションでは `sonnet`・`opus`・`haiku`・`fable`（観察）。定義の `model` より先。再開しても保たれる | 置けない（立てる側がその都度渡す） | 本文で確認 | C1、観察 |
| 定義の frontmatter の `model`（`.claude/agents/*.md`） | `sonnet`・`opus`・`haiku`・`fable`、フルの ID（`claude-opus-5-5` など）、`inherit`。省くと順に従う | **置ける**（`.claude/agents/` はリポジトリに入れて共有できる） | 本文で確認 | C1 |
| `--agents` の JSON の `model` | 定義と同じ。そのセッションだけ | 置けない | 本文で確認 | C1 |
| 環境変数 `CLAUDE_CODE_SUBAGENT_MODEL` | エイリアスかフルの名前。"The default model for subagents, agent team teammates, and workflow agents that aren't assigned a model another way."。`inherit` は未設定と同じ。**Explore と Plan は変えない** | **置ける**（`.claude/settings.json` の `env`） | 本文で確認 | C1、C2、C5 |
| `CLAUDE_CODE_SUBAGENT_MODEL_FORCE=1` | 上の変数を全部に強いる。"Claude Code ignores the `model` field in subagent definitions, and Claude can't pass a model when it starts a subagent."。fork と、`model: inherit` のスキルの subagent は親のまま。v2.1.257 から | **置ける**（`env`） | 本文で確認 | C1 |
| mod の `agent.spawn` | 立つ直前に `next({ ...e, model })` でモデルを決められる（コードで決める） | mod の導入が要る。リポジトリだけで効くかは調べていない | 本文で確認、リポジトリの件は未確認 | C14 |
| PreToolUse の hook の `updatedInput` | Agent ツールの入力には `model` があり、`updatedInput` は "replaces a tool's arguments before it runs"。これで `model` を書き換えられるとみられる | 置ける（`.claude/settings.json` の `hooks`） | 入力と updatedInput は本文で確認、`model` を変えられるかは本文からの読み取り | C11 |
| `availableModels` | 許す一覧。サブエージェントのモデルも縛り、外れたら別のモデルに置き換える。**メインのモデルも縛る**ので、サブエージェントだけ Fable を禁じる用途には向かない。`deniedModels` は managed だけ | `availableModels` は "Any file" | 本文で確認、向かないのは本文からの読み取り | C2、C4 |
| Workflow の `agent()` | "A model the script names for a stage counts as the per-invocation model in that order. When nothing else assigns one, the agent runs on your session's model." | 台本の中 | 本文で確認 | C8 |
| スキルの `context: fork` と `agent` | スキルを `agent` で指したサブエージェントの型で走らせる。モデルはその型の定義に従う（"The `agent` field determines the execution environment (model, tools, and permissions)"）。スキルの `model` は `/name` で呼んだターンのモデルで、"When Claude runs the skill, the session keeps its model." | 置ける（`.claude/skills/`） | 本文で確認 | C12 |
| 別名の向き先 `ANTHROPIC_DEFAULT_OPUS_MODEL` など | エイリアスが指すモデルを変える（フルの名前） | 置ける | 本文で確認 | C2 |

### 組み込みのエージェント種別の既定

| 種別 | 既定のモデル | `CLAUDE_CODE_SUBAGENT_MODEL` だけで変わるか | 出典 |
|---|---|---|---|
| general-purpose | "the parent conversation's model by default, following the model order" | 変わる（本文からの読み取り: 順の3番目が効く） | C1 |
| claude（迷ったときの受け皿） | "None of its own; follows the model order" | 変わる（同上） | C1 |
| Explore | 親のモデル。ただし "When the parent conversation runs Fable, Explore runs on Opus or stays on Fable, based on how you connect."（購読・Console・`ANTHROPIC_BASE_URL` のゲートウェイでは Opus、Bedrock などでは Fable のまま）。同じ名前の `Explore` をプロジェクトに定義すれば、その `model` で上書きできる | 変わらない（FORCE なら変わる） | C1 |
| Plan | "inherits from the parent conversation, unless you set `CLAUDE_CODE_SUBAGENT_MODEL` and force it onto every subagent" | 変わらない（FORCE なら変わる） | C1 |
| fork | "a fork sees the same system prompt, tools, model, and message history as its parent conversation"。"Model: Same as the parent conversation" | 変わらない（FORCE でも変わらない） | C1 |
| statusline-setup / claude-code-guide / web-fetch | Sonnet / Haiku / Haiku（使えなければ親） | — | C1、C10 |
| 入れ子のサブエージェント | 立てたサブエージェントのモデルを継ぐ（`inherit`・`model` なし・組み込み・fork） | — | C1 |

- このセッションの Agent ツールの説明文の `model` は "Optional model override for this agent. Takes precedence over the agent definition's model frontmatter. If omitted, uses the agent definition's model, else the default (inherits from the parent unless a default subagent model is configured). Ignored for subagent_type: \"fork\" — forks always inherit the parent model." だった（観察）。文書の順と一致する。

### リポジトリ全体に効かせられるか

| 問い | 答え | 確かさ | 出典 |
|---|---|---|---|
| プロジェクトの `.claude/settings.json` の `env` に置けるか | 置ける。`env` の scope は "Any file"。プロジェクトの設定が置けない変数の一覧（設定の置き場、テレメトリーの送り先、サインインなど）に、モデルの変数は無い | 本文で確認 | C4 |
| いつ効くか | "Variables Claude Code classifies as safe, such as model selection, timeouts and limits, and feature toggles: at startup from every settings file"。ほかの `env` はワークスペースを信頼したあと | 本文で確認 | C4 |
| シェルの値との関係 | 設定の値がシェルの同じ変数を上書きする。**ただし Claude Desktop や self-hosted の runner が起動するときは、その起動環境が既に持つ変数が先** | 本文で確認 | C4 |
| クラウドのセッション | リポジトリ1つのセッションでは `.claude/settings.json` を読む。**プロジェクトのスレッドでは `env` を読まない**。**リポジトリが複数のセッションでは `enabledPlugins` と `extraKnownMarketplaces` だけを読む** | 本文で確認 | C3 |
| ユーザー設定（`~/.claude/settings.json`）との関係 | 設定の優先順の高いほうが勝つ（プロジェクトはユーザーより上） | 本文で確認 | C4 |
| 今のリポジトリと手元 | `.claude/settings.json` の項目は `hooks` と `permissions` だけで `env` は無い。ユーザー設定の `env` にも、モデル・サブエージェント・fork の変数は無い。`.claude/agents/` の3つの定義（`docs-review`・`policy-review`・`preferences-review`）に `model` は無い | 観察 | — |
| fork を止める | `permissions.deny` に `"Agent(fork)"`（fork だけ止める）か、`env` に `CLAUDE_CODE_FORK_SUBAGENT=0`（fork のモード自体を切る）。fork のモードは v2.1.302 から既定で入る | 本文で確認 | C1 |

当てはめ（本文からの読み取り）:

- `env` に `CLAUDE_CODE_SUBAGENT_MODEL` だけを置くと、**定義の `model` と立てる側が渡す `model` が勝つ**ので、「既定は Sonnet、レビュー役は定義で Opus、立てる側が要るときは opus を渡す」が両立する。fork・Explore・Plan はこの既定から外れる。
- FORCE も置くと、全部が1つのモデルになり、定義で Opus と Sonnet を分ける Issue の案と両立しない。

## 問い3: 親のエージェントにその場でモデルを選ばせる仕組み・推奨はあるか

| 主張 | 確かさ | 出典 |
|---|---|---|
| 呼び出しの `model` は "which Claude can pass when it starts the subagent"。仕組みはある | 本文で確認 | C1 |
| **親がどの作業にどのモデルを渡すべきかの基準**は、sub-agents・model-config・tools-reference・best-practices に無い | 探したが記述なし | C1、C2、C7、C10 |
| このセッションの Agent ツールの説明文は、立てるかどうか（"When in doubt, don't spawn."、"Several at once spend tokens in a burst the user didn't ask for. Weigh those tokens against the accuracy they buy"）は書くが、モデルの選び方の基準は書かない。`effort` の引数は "Set this ONLY when the user, or instructions such as CLAUDE.md or a skill, explicitly ask ..., never on your own judgment" と縛るが、`model` にはその縛りも推奨も無い | 観察 | — |
| Workflow: "Ask Claude to use a smaller model for stages that don't need the strongest one when you describe the task"（人が頼む形） | 本文で確認 | C8 |
| エージェントチーム: 人がプロンプトで名指す（"Use Sonnet for each teammate."）。`teammateDefaultModel` は消え、"Name the model in your prompt instead." | 本文で確認 | C9 |
| サブエージェントの自動の委任は、定義の `description` で決まる（"Claude uses each subagent's description to decide when to delegate tasks."）。モデルは定義に書く | 本文で確認 | C1 |
| マルチエージェントの記事: "**Agents struggle to judge appropriate effort for different tasks, so we embedded scaling rules in the prompts.**"（簡単な調べは1体で 3〜10 回の道具、比べるなら 2〜4 体、など）。ここでの「effort」はサブエージェントの数と道具の回数で、モデルの選び方そのものではない | 本文で確認、モデルに当てはまるかは本文からの読み取り | B2 |
| ブログ: "Start with default effort levels for each model and tune as a general preference based on the type of work you do rather than task-by-task."、"Most of the time, you shouldn't be thinking about either setting." | 本文で確認 | B1 |
| Best practices: "Most of the time, you want Claude to decide." 一方で "The deterministic kind is for when you want to make sure certain things *always* happen (or never happen), no matter what the model decides."。決定的な側の例は hook・deny のルール・managed settings | 本文で確認 | C7 |
| advisor: Claude が要所で強いモデルに相談する仕組み。"You choose which model acts as the advisor, and Claude decides when to call it."。向くのは "long, multi-step tasks where most turns are routine but plan quality determines the outcome"。測った例では、Opus 5.5（`high`）に Fable 5.1 の advisor を付けて 1.7 点上がり、費用は約 2.1 倍（誤差の端） | 本文で確認 | C13、P4 |

当てはめ（本文からの読み取り）: Anthropic の文書は「モデルの選択を親に任せる」ことを勧めても止めてもいない。勧めているのは、(a) 作業の種類ごとの既定を人が定義・設定に書く、(b) 必ず守りたいことは設定・hook で決定的にする、(c) その場で強いモデルが要る場面は advisor か effort で拾う、の3つ。「その場で選ばせる」ための判断の材料（作業の種類とモデルの対応）は、文書には無く、人が書かないと親に渡らない。

## 問い4: 利用枠・費用の観点で Anthropic が勧めていること

| 主張 | 確かさ | 出典 |
|---|---|---|
| "agents typically use about 4× more tokens than chat interactions, and multi-agent systems use about 15× more tokens than chats."（2025年、Opus 4 と Sonnet 4 の頃の測り方）。"most coding tasks involve fewer truly parallelizable tasks than research" | 本文で確認 | B2 |
| 同じ記事で、Opus 4 の親と Sonnet 4 のサブエージェントの組は、Opus 4 だけより内部の調べものの評価で 90.2% 良かった | 本文で確認 | B2 |
| "Agent teams use approximately 7x more tokens than standard sessions when teammates run in plan mode"。"Use Sonnet for teammates." | 本文で確認 | C6 |
| サブエージェントの要求は親と同じ枠を減らす（"every subagent sends its own requests and they count against the same usage as your main conversation"）。新しいサブエージェントは文脈を集め直すので遅いこともある | 本文で確認 | C7 |
| "The subagent's own requests still draw on your usage. To spend less on them, choose a smaller model for a subagent or run every subagent on one model." | 本文で確認 | C6 |
| fork は親のプロンプトキャッシュを読むので "a fork costs less than a fresh subagent for tasks that need the same context."。普通のサブエージェントは自分のキャッシュを作り直し、既定の寿命は5分 | 本文で確認 | C1、C15 |
| `/usage` で、スキル・サブエージェント・プラグインごとの使った割合を見られる | 本文で確認 | C6、C7 |
| **Fable と usage credits**: "Depending on your plan and seat tier, Fable usage can bill to usage credits instead of drawing on your plan's included limits."。`-p` や確認を出さない SDK では "Claude Code bills it without asking." | 本文で確認 | C2 |
| 組み合わせ: "Tune one model before you add a second"。サブエージェントへの委任が得だったのは「長い費用の尾のある決まりきった作業」と「1つの文脈に収まらない作業」だけ。欠陥探しの評価で、**Opus 5.5 ＋ Sonnet 5.5 のサブエージェントは、Opus 5.5 の1セッションずつより約3分の1安く点はほぼ同じ。Fable 5.2 を親にすると 19% 高く点はほぼ同じ** | 本文で確認 | P4 |
| Haiku 5.5 のサブエージェントをコーディングに足すと、費用 32% 減・合格率約4ポイント減で、effort を下げるのと同じくらい | 本文で確認 | P4 |
| Workflow は 25 体を超えるか、見込みが 150 万トークンを超えると「Large workflow」の警告を出す（止めはしない） | 本文で確認 | C8 |
| 同時に走るサブエージェントの上限は既定 20 | 本文で確認 | C1 |

## 開発者の今のやり方との照らし合わせ（本文からの読み取り）

```mermaid
flowchart LR
  subgraph 今のやり方
    A1[既定: Opus]
    A2[明確な作業: Sonnet]
    A3[明確でない作業<br>考える・方向を評価: Fable]
  end
  subgraph Anthropic の指針
    B0[大量・単純・確かめられる: Haiku]
    B1[既定: Opus 5.5 既定 effort]
    B2[日々のコーディング・決まった作業: Sonnet 5.5]
    B3[Opus の effort を上げる]
    B4[長く難しい推論・曖昧な問題で<br>Opus でも足りない: Fable 5.2]
    B5[要所だけ強いモデル: advisor]
  end
  A1 --- B1
  A2 --- B2
  A3 -. 間に段がある .- B3
  A3 --- B4
  A3 -. 別の道 .- B5
```

| 点 | 合っているか | 根拠 |
|---|---|---|
| 既定を Opus にする | 合う | P1「Most workloads start with Claude Opus 5.5」、C2 の既定 |
| 明確な作業を Sonnet にする | 合う | P1「everyday coding」、C6「Sonnet handles most coding tasks well」 |
| 明確でない作業を Fable にする | 半分合う。C2 は曖昧な問題・設計の判断に Fable を挙げる。一方 P1・P4 は、Fable の前に Opus の effort を上げる段を置き、Fable を「長く続く・難しい推論」に絞る。短い評価の作業は advisor という道も文書にある | C2、P1、P4、C13 |
| サブエージェントの扱い | 文書は「サブエージェントで賢くはならない」とし、単純なものは Haiku、レビューや並べる作業は小さいモデルを勧める。照合のレビュー役は Fable を要する種類（長い・難しい推論）には当たらないとみられる | C7、C6、P4 |
| Haiku | 今のやり方に無い。文書は単純なサブエージェントに何度も勧める | P1、C6、C7 |
| 作業ごとに選ぶか | ブログは「作業ごとでなく種類ごとの普段の好み」で決めるよう勧める。今のやり方も種類ごとの決めごとなので、この点は合う | B1 |

## 確かめていないこと

- 実際にサブエージェントを立て、`/tasks` や終わりの知らせでモデルが文書どおりに決まるか（Issue #1151 の受け入れ条件）。
- `.claude/settings.json` の `env` の `CLAUDE_CODE_SUBAGENT_MODEL` が、手元の版（v2.1.318）と Claude Code on the web の今のセッションで効くか。
- PreToolUse の `updatedInput` で Agent ツールの `model` を書き換えられるか。mod の `agent.spawn` をリポジトリだけで入れられるか。
- 購読の利用枠が、モデルごとにどれだけ減るか（トークン単価との関係）。文書に数字は無かった。
- 2025年の「4倍・15倍」が今のモデル（Claude 5 系）でも同じか。

## 出典一覧

Anthropic の API の文書（platform.claude.com、Markdown 版。2026-11-29）
- P1 Choosing the right model: https://platform.claude.com/docs/en/about-claude/models/choosing-a-model
- P2 Models overview: https://platform.claude.com/docs/en/models/overview
- P3 Pricing: https://platform.claude.com/docs/en/about-claude/pricing
- P4 Optimizing for cost and intelligence（Compare models on cost per task、Combine models、Orchestrator strategy、Advisor strategy）: https://platform.claude.com/docs/en/about-claude/models/optimizing-for-cost-and-intelligence
- P5 Claude Fable 5.1: https://platform.claude.com/docs/en/models/fable-5-1/overview
- P6 Claude Fable 5.2: https://platform.claude.com/docs/en/models/fable-5-2/overview

Claude Code の文書（code.claude.com/docs、Markdown 版。2026-11-29）
- C1 Create custom subagents（Built-in subagents、Choose the subagent scope、Frontmatter reference、Choose a model、Run every subagent on one model、Fork the current conversation、Disable specific subagents）: https://code.claude.com/docs/en/sub-agents
- C2 Model configuration（Model aliases、Work with Fable、Fable and usage credits、Restrict model selection、`default` model setting、Environment variables、Version history）: https://code.claude.com/docs/en/model-config
- C3 Settings（Settings in cloud sessions）: https://code.claude.com/docs/en/settings
- C4 Settings reference（`env`、`availableModels`、`deniedModels`、`advisorModel`、`teammateDefaultModel`）: https://code.claude.com/docs/en/settings-reference
- C5 Environment variables（`CLAUDE_CODE_SUBAGENT_MODEL`、`CLAUDE_CODE_SUBAGENT_MODEL_FORCE`）: https://code.claude.com/docs/en/env-vars
- C6 Manage costs effectively（Choose the right model、Delegate verbose operations to subagents、Agent team token costs）: https://code.claude.com/docs/en/costs
- C7 Best practices（deterministic と non-deterministic、Change the model and effort、Know what subagents cost）: https://code.claude.com/docs/en/best-practices
- C8 Workflows（Cost、モデルの決まり方）: https://code.claude.com/docs/en/workflows
- C9 Agent teams（Specify teammates and models）: https://code.claude.com/docs/en/agent-teams
- C10 Tools reference（Agent tool behavior、Which model the web-fetch subagent runs on）: https://code.claude.com/docs/en/tools-reference
- C11 Hooks（Agent の入力、PreToolUse の `updatedInput`、SubagentStart）: https://code.claude.com/docs/en/hooks
- C12 Skills（`model`・`context`・`agent` の frontmatter、Run skills in a subagent）: https://code.claude.com/docs/en/skills
- C13 Escalate hard decisions with the advisor tool: https://code.claude.com/docs/en/advisor
- C14 Mods reference（Subagents の `agent.spawn`）: https://code.claude.com/docs/en/plugins/mods/reference
- C15 Prompt caching（Subagents and the cache）: https://code.claude.com/docs/en/prompt-caching

Anthropic の記事
- B1 Choosing a Claude model and effort level in Claude Code（claude.com の blog、2026-07-07。C2 から指されている）: https://claude.com/blog/claude-model-and-effort-level-in-claude-code
- B2 How we built our multi-agent research system（anthropic.com の engineering、2025-06-13）: https://www.anthropic.com/engineering/multi-agent-research-system

nu-tori の中と手元（2026-11-29 の作業ツリー）
- Issue #1151、`.claude/settings.json`、`.claude/agents/docs-review.md`・`policy-review.md`・`preferences-review.md`、このセッションの Agent ツールの説明文、`claude --version`（2.1.318）
