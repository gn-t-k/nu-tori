# サブエージェントと子のセッションを動かす

## サブエージェントを立てる

`isolation: "worktree"` で立てるサブエージェント（`/implement-spec` の実装役など）には、次の書き方を指示に入れる。worktree の見張りは、git が worktree の外で動かないと確かめられない Bash を拒む。#613 では実装役のコマンドが84回拒まれ、そのたびに打ち直した

- ファイルは Read・Write・Edit で読み書きする。heredoc でファイルを書く形と、`F=<パス>; sed -n 1,9p $F` の形が拒まれる
- Bash は1回に1つのコマンドにする。`&&`・`;` でつなぐと拒まれる
- パスと値は、変数にせず二重引用で直に書く。cd せず、worktree の中の絶対パスで指す

worktree やセッションを並べるときは、pstack の `principle-separate-before-serializing-shared-state` を読む。#613 では、並べた実装役が同じ DerivedData を取り合い、`database is locked` で落ちた

### モデル

Claude Code でサブエージェントを立てるときは、作業の種類で決まるモデルで立てる。どのモデルが何に強いかと値段は、Anthropic の文書を正とする（2026-11-29 に読んだものは `docs/research/subagent-model-selection.md`）。ここには、このリポジトリの立て方への当てはめだけを置き、版の番号は書かない。Codex と Cursor のセッションで立てるときのモデルは決めていない。

| 作業の種類 | モデル | 決める場所 |
| --- | --- | --- |
| 照合のレビュー役（`preferences-review`・`policy-review`・`docs-review`。定義は `docs/agents/agent-config.md`） | 各定義の `model` が正 | 定義の `model` |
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
