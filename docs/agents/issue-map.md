# 見取り図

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

## 更新する

毎朝、定期のタスクが更新する。開発者に「見取り図を更新して」と言われたときは、同じ手順をそのセッションで行う。

1. Issue: `scripts/issue-map issues > <スクラッチパッド>/issues.json`
2. セッション: `list_sessions` で、`status_bucket` が `SESSION_STATUS_BUCKET_WORKING`・`SESSION_STATUS_BUCKET_BLOCKED`・`SESSION_STATUS_BUCKET_REVIEW_READY` のセッション（終わっていないセッション）を読み、名前が `#<番号>` で始まるものの番号を集める。`has_more` のあいだは次のページも読み、終わっていないセッションが1つも無いページが出たらやめる。`{"at": "<今の ISO 時刻>", "active": [<番号>, ...]}` を `sessions.json` に書く。`list_sessions` が無いセッション（定期のタスクが立てるセッション）は `sessions.json` を作らず、次の手順で `issues` だけを書く（`snapshot/sessions` は前の写しのまま残り、ページはその時刻を出す）。ページの終わっていないセッションの印は、開発者に言われて更新したときにだけ新しくなる
3. 台帳: Mac のセッションと、nu-tori-ops を source にしたセッション（`docs/agents/ops.md`）は、`scripts/issue-map ledger > <スクラッチパッド>/ledger.json`。読めないセッションは `ledger.json` を作らず、次の手順で `issues` と `sessions` だけを書く（`snapshot/ledger` は前の写しのまま残る）
4. ArtifactData の list で `snapshot` の文書の `version` を読み（`out_dir` を渡して中身を会話に出さない）、batch で、上で作った JSON の文書だけを `set` する（`collection` は `snapshot`、`doc_id` は `issues`・`sessions`・`ledger`、`file_path` に上の JSON、`if_version` に読んだ `version`。まだ無い文書には `if_version` を付けない）

定期のタスクは2つで、どちらも毎回新しいセッションで動く。

- 「nu-tori 見取り図: Issue とセッションを更新する」（`trig_011D5pwqPZy4VZnAKuzzfw1F`、環境 `nu-tori`、毎朝 5:43）。手順の 1・4
- 「nu-tori 見取り図: 集客の台帳を更新する」（`trig_015v4nKPHSL2YHQtBKcQwDKY`、環境 `nu-tori-discovery`、毎朝 5:47）。週の報告のタスクと同じく、nu-tori-ops を source にしたセッションで動く。スクリプトは公開の nu-tori にあるので、`git clone` で取り、その `scripts/issue-map ledger` を回して、手順の 3・4 を行う

**Why:** nu-tori のセッションは nu-tori-ops を読めず、nu-tori-ops を source にしたセッションは nu-tori の Issue を読めない（`docs/agents/ops.md`）ので、読める側がそれぞれ自分の文書だけを書く。GraphQL はクラウドのセッションから呼べないので、`scripts/issue-map` は REST だけで読む。

## ページを直す

`scripts/issue-map.html` を直したら、Artifact の publish に、上の URL を `url` に、ファイルを `file_path` に渡して載せ直す。`capabilities` は渡さない（渡さなければ、今の `db` と `user` を引き継ぐ）。データの形（`scripts/issue-map` の出力）を変えたら、ページと同じ PR で直し、載せ直したあとに上の手順で更新する。
