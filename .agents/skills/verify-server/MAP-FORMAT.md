# 地図の機能のファイルの形

`features/` の機能のファイルを足す・直すときの形。節の並びは pstack の `create-verification-skill` の `references/feature-map-example/` で、いまある機能のファイルと同じにする。入口には、アプリの操作と、そのとき端末が呼ぶ API を書く。

作りの説明は書かない。書くのは、ユーザーの経路、送る要求、要る状態、見える結果だけ。いまある機能だけを書き、予定の機能は書かない（`/pstack:maintain-verification-skill` が、アプリと食い違う地図をずれとして扱うため）。

## Issue の受け入れ条件から移すとき

実装の PR では、Issue の受け入れ条件（書き方は `docs/agents/issue-tracker.md` の「機能の受け入れ条件を地図の形で書く」）を、機能のファイルに移す。ID と振る舞いの行は `Sub-features` に、入口は `How to get to it (user POV)` に、前提は `Preconditions:` に、見える結果は `Driving it with verify-server` の項目に、文言を変えずに移す。

- 見える結果には、動かして確かめた送るコマンドを足す。`Gotchas` も、動かして見つけたものを書く
- 前提が、ほかの項目で作れる状態（「取り込んだ体重記録」は体重記録の「取り込む」で作れる）なら、`Preconditions:` に足さず、その項目のあとに並べる
