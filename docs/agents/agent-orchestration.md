# サブエージェントと子のセッションを動かす

## サブエージェントを立てる

`isolation: "worktree"` で立てるサブエージェント（`/implement-spec` の実装役など）には、次の書き方を指示に入れる。worktree の見張りは、git が worktree の外で動かないと確かめられない Bash を拒む。#613 では実装役のコマンドが84回拒まれ、そのたびに打ち直した

- ファイルは Read・Write・Edit で読み書きする。heredoc でファイルを書く形と、`F=<パス>; sed -n 1,9p $F` の形が拒まれる
- Bash は1回に1つのコマンドにする。`&&`・`;` でつなぐと拒まれる
- パスと値は、変数にせず二重引用で直に書く。cd せず、worktree の中の絶対パスで指す

worktree やセッションを並べるときは、pstack の `principle-separate-before-serializing-shared-state` を読む。#613 では、並べた実装役が同じ DerivedData を取り合い、`database is locked` で落ちた

## 子のセッションを読む

立てた子のセッション（`create_session`）の様子は、小さいほうから読む。`list_events` は `kinds` で絞ってもイベントの本文が大きく、出力の上限（約10万文字）を超えて読み直すことになった（#910 の親のセッションと振り返りのセッション。#933）

1. `get_session` の `status_bucket` と `post_turn_summary`（1件3千文字ほど）で、終わったか、何をしたかを見る。足りればここで止める
2. 中身が要るときは、`list_events` を `kinds` で絞って呼ぶ。`["assistant"]` は `limit: 100` でも上限に収まった。`["user"]`（ツールの結果を含む）と、絞らない呼び方は、`limit: 100` で13万〜27万文字になり、ファイルに置かれた。`["result"]` は1件に計測の値が数千文字つく
3. ファイルに置かれたら、`scripts/session-events <ファイル>` でイベントごとの1行にする（ツールの結果は頭だけにする。27万文字が2万文字ほどになった）。最後の行の `before_id` で、前のページを読む
