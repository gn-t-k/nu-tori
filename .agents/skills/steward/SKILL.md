---
name: steward
description: このリポジトリの PR を CI が通って merge できるまで見張るときの決まり。Claude Code on the web の PR の見張りが読む。
disable-model-invocation: true
---

# PR の見張り

## merge の条件の節

PR の本文の `## merge の条件` のフェーズが `フェーズ1` か `フェーズ2` の PR は、`docs/agents/review.md` のそのフェーズの節の merge の条件のとおりにそろうまで、merge できる状態に入らない。merge するのは PR を出したセッションか、それを引き継いだセッションで、ここでは、そろっているかを見て、そろっていないものをそのセッションに返す。欠けているのが、開発者の判断を待つ指摘が残っていることだけなら、返さずに開発者の判断を待つ。

- 照らしたコミットから先頭のコミットまでが取り込んだだけの merge コミットかは、`git log --no-merges <照らしたコミット>..<先頭のコミット> ^origin/<マージ先のブランチ>` が空で、そのあいだの merge コミットの `git show --remerge-diff` が空かで見る
- フェーズが `待つ` か `調べもの` の PR は、この節では見ない
