---
name: monthly-finance
description: 前の月の Cloudflare の利用額と App Store のサブスクリプションの数字を、非公開のダッシュボード「nu-tori のお金」の月の行に書く。毎月の予定のタスクで動かすとき、または開発者に「先月のお金の数字を書いて」と頼まれたときに使う。
---

# 月のお金の数字を書く

決まり（数字を置く場所、鍵、式の正本）は `docs/agents/read-finance.md` にある。先に読む。このスキルは、その月の行を埋める手順だけを持つ。2・3 は環境 `nu-tori-finance` で回す。

## 1. 月を決める

前の暦の月を `YYYY-MM` にする。今日が 2026-12-02 なら 2026-11。

## 2. Cloudflare を読む

`scripts/finance cloudflare <YYYY-MM>` を回す。出力の JSON は `usd`（その月に使った額、ドル）、`usageUsd`（従量）、`subscriptionsUsd`（定額の契約）、`source` を持つ。止まったら Cloudflare の分は書かず、理由を控える。

## 3. App Store を読む

`scripts/finance app-store <YYYY-MM>` を回す。出力の JSON は `subscribersByDuration`（月末の日の、期間ごとの有料で有効な人数）、`mrrJpy`、`proceedsJpy`（手取り）、`newSubscribers`、`cancellations`、`activeAtStart`（月初めの日の有料で有効な人数）、`daysWithoutReport`（レポートが無かった日）、`source` を持つ。止まったらサブスクリプションの分は書かず、理由を控える。

## 4. 月の行を決める

1. `read-finance.md` の「ダッシュボードの数字を書き換えるとき」の読み方で `datasets/months` の months.json（行の配列）を取り、`version` と古い asset の id（`source.url` の `/_blob/<32桁の id>`）を控える
2. その月の行が無ければ、次の行を作る

   ```json
   {"month": "<YYYY-MM>", "anthropic_usd": null, "anthropic_from": "未入力。開発者が Console の nu-tori-production の額を伝える", "proceeds_jpy": 0, "proceeds_from": "サブスクリプションの数字がまだ入っていないので 0 として扱う", "acquisition_hours": null, "acquisition_hours_from": "未入力。開発者がその月に人を得るのに使った時間を伝える"}
   ```

3. あれば、ほかの列を残して、下の列だけを埋める。行は `month` の昇順に並べる
   - 2 が通り、`cloudflare_usd` が null か無いとき: `cloudflare_usd` に `usd`、`cloudflare_from` に「scripts/finance cloudflare <YYYY-MM>（定期のタスク、<今日の日付>）。従量 <usageUsd> ドル + 定額の契約 <subscriptionsUsd> ドル」
   - 3 が通り、`subscriptions_from` が無いとき: `subscribers_by_duration`（そのまま）、`mrr_jpy`、`proceeds_jpy`、`new_subscribers`、`cancellations`、`active_at_start` を出力から書く。`proceeds_from` に「scripts/finance app-store <YYYY-MM>（定期のタスク、<今日の日付>）。Summary Sales Report の Units × Developer Proceeds の合計」、`subscriptions_from` に「scripts/finance app-store <YYYY-MM>（定期のタスク、<今日の日付>）。<source>。レポートが無かった日: Subscription <日数> 日、Event <日数> 日、Sales <日数> 日」。月末の人数と解約率はページが月の行から出すので、行に持つのは上の列だけにする
4. どちらも埋めるものが無ければ、何もせずに終える。二重に書かないため

## 5. 上げる

`read-finance.md` の「ダッシュボードの数字を書き換えるとき」の手順で上げる。新しい months.json はスクラッチパッドに書き、`if_version` には 4 で控えた `version` を、`updated.by` には「定期のタスク（<YYYY-MM> の行）」を使う。

## 6. 返事

次の4つを短く書く。

- どの月の行に、Cloudflare とサブスクリプションのどちらの列を書いたか
- 書かなかったものと、その理由
- 手で入れる数字（Anthropic の額・CAC の時間・予算）は、開発者がセッションで伝えると埋まること
- `daysWithoutReport` で月初めか月末の日の Subscription が無いときは、人数が少なく出ているかもしれないこと
