# 表の設計

記録の表（Durable Object の SQLite と D1）を足す・変えるときの進め方。

## 時機と置き場

- 表は、仕様ごとに、その仕様で増える・変わる分だけを設計する。仕様で表が増える・変わるなら、`/to-spec` を呼ぶ前に、ユーザーに `/erd-design` を範囲「差分」で呼ぶよう促す。仕様の範囲は「[仕様の分け方](https://github.com/gn-t-k/nu-tori/issues/91)」の解決コメント
- `/erd-design` の出力ファイルは `.scratch/erd-design/<仕様の名前>.md` に置く（コミットしない作業のファイル）。決まった ERD と設計判断は、仕様の Issue の Implementation Decisions の「Schema changes」に書く。そのあとの正本の移り方は `docs/agents/decisions.md`

## 要件として読むもの

- 概念モデル: `docs/ui-design/0001-first-release/03-concept-model.md`
- 用語: `GLOSSARY.md`
- 同期の約束: 「[端末とサーバーの同期とオフライン時の振る舞い](https://github.com/gn-t-k/nu-tori/issues/26)」の追記の「同期」
- その仕様の決定チケット: 「仕様の分け方」の解決コメントの「仕様ごとに読む決定チケット」
- 既存の表: 下の「既存の表の置き場」
- DB と移行の決まり: `server/AGENTS.md` の「DB」
- 表の形の考え方（値が無いことの表し方、イベントの表、時刻の列の名付け）: `.claude/skills/erd-design/references/table-design-rules.md`。種類ごとの表（サブセットの表）にするかは、同じフォルダの `phase3-representation.md` の「ステップ1」。行数や SQL が減ることは、表をまとめる理由にしない

## `/erd-design` の既定と違う前提

- 記録の DB はアカウントごとに1つ（ADR-0012）。1つの DB には1人分の記録だけが入るので、1人分として設計する。アカウントは D1 の認証の表にある
- 移行に、CHECK 制約、記録の表のアカウントを指す列、一律の `created_at`・`updated_at` を書くと、`scripts/check server` が止める

## 既存の表の置き場

表の宣言は、記録の種類のまとまりの `server/src/<種類>/durable-object/*-tables.ts` にある。記録の種類でない推定の出来事は `src/estimation/`、返事の流れは `src/reply/`、課金は `src/subscription/`（D1 の表は `src/subscription/d1/`）、帳簿の表と種類をまたぐ表は `src/durable-object/`。仕様ごとの、表の形の決定は次のとおり。

- 体重記録（#103、直しの形は #977）: 記録の行は UPDATE せず、直した値は修正の表に書き足す。時刻とタイムゾーンは組で「いつ測ったか」の1つの事実なので、時刻の修正の1つの表に持つ。移行の例外は宣言のコメントにある
- 食事（#188）と食事を直す仕様（#332）: 表を足すときは、親の表の束を import して外部キーを張る。表の束が互いを指す（料理 ↔ 材料、料理 ↔ 推定の出来事）ところは、指し返すほうの `references` に `(): AnySQLiteColumn =>` と型を書き、型の推論の循環を切る
- 文章と会話（#419）: 読み分けで提供元を呼んだこと（`sent_text_classification_calls`）を書く時機は `docs/agents/server-llm.md` の「読み分け」
- 目標（#523）と週の見直し（#613）: どの表も書き足すだけで、UPDATE も DELETE もしない。値が無いことは、サブセットの表に行が無いことで表す（維持の目標、閉じていない目標、始まりでない推定）。目標の向きは列に持たず、行の有無と体重の大小から出す。DB の制約で保てない決まり（週の見直しは見送りか見直した推定のどちらか一方を持つ、など）は書く口が書く前に確かめる
- いつもの料理（#1254）と材料の作られた経路（#1267）: 材料は経路によらず `ingredients` に置き、推定で作ったか写して作ったかは経路の表（`estimated_ingredients`・`copied_ingredients`）に持つ。材料の子の表は `ingredients` だけを指す。経路を足すときは経路の表を1つ足し、今の材料と直していない量の出どころの出し方（`create-ingredient-store.ts`）を直す
- 課金（#647）: 判定（無料体験の最後の日、サブスクリプションの終わりなど）は `src/subscription/domain/` の純粋な関数で、表にもキャッシュの列にも持たない。帳簿に状態の変更を載せたときの状態（#881）は、比べるためだけの JSON の文字列で、読み戻さない
