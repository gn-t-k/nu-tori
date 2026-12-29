---
name: fix-main-ui-test
description: main の UI テストが落ちた Issue（題が「main の ios-ui-test が落ちている」）を直す PR を出し、開発者の判断が要らないものは merge まで進める。毎朝の予定のタスクで動かすとき、または開発者に「main の UI テストの落ちを直して」と頼まれたときに使う。
---

# main で落ちた UI テストを直す

merge の条件の正本は `docs/agents/review.md` の「main で落ちた UI テストを直す PR」。

## 1. 拾う

`gh api "repos/gn-t-k/nu-tori/issues?state=open&labels=bug&per_page=100"` から、題が `main の ios-ui-test が落ちている` で始まる Issue を集める。無ければ「無い」と控えて終える。開いた PR（題か本文が同じ Issue を指すもの）がある Issue は拾わない。

同じ原因で落ちていそうな Issue（同じクラス、同じ main のコミットから）は1つの PR にまとめる。

## 2. 原因を決める

pstack の poteto-mode の Bug fix の playbook で、Issue の本文とコメントの失敗の要約と、落ちた回の成果物（`docs/agents/ci.md`）を読む。どれかに分ける。

- **アプリが壊れた**: 落ち始めた main のコミットで、テストが確かめる振る舞いが変わった
- **テストが古い**: 開発者が決めた変更（Issue や PR に決定がある）に、テストが追いついていない
- **テストが揺れる**: 同じコミットで通る回と落ちる回がある（Issue のコメントに緑に戻った記録がある、など）

決められなければ PR を出さず、分かったことを Issue のコメントに書いて終える。

## 3. 直して PR を出す

`docs/agents/git.md` のとおりブランチを切り、直して `scripts/check ios --fix` を通し、PR を出す。PR の本文で、直す Issue を `Closes` で指し、2 の分け方と根拠（落ち始めたコミット、決定のリンク、揺れの記録）を書く。

## 4. 確かめる

`gh workflow run ios-ui-test.yml --ref <ブランチ>` で全件を回し、終わりを待つ（約1時間。2台に分かれ、成果物も台ごとに `ios-ui-test-report-<番号>` になる）。拾った Issue のテストが通ったら、そのランの URL を PR の本文の `## 確かめ` に書く。落ちたら直して回し直す。2回直しても落ちたら、そこで止めて PR に書く。

## 5. merge するか決める

`docs/agents/review.md` の「main で落ちた UI テストを直す PR」の条件がそろえば merge し、そろわなければ PR を残す。どちらにしたかと理由を、最後の返事の1行目に書く（朝の知らせが拾う）。
