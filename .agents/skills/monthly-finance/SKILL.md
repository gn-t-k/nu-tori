---
name: monthly-finance
description: 前の月の Cloudflare の利用額と App Store のサブスクリプションの数字を、非公開のダッシュボード「nu-tori のお金」の月の行に書く。毎月2日の予定のタスクで動かすとき、または開発者に「先月のお金の数字を書いて」と頼まれたときに使う。
---

# 月のお金の数字を書く

決まり（数字を置く場所、鍵、式の正本）は `docs/agents/read-finance.md` にある。先に読む。このスキルは、その月の行を埋める手順だけを持つ。鍵は環境 `nu-tori-finance` にだけあるので、ほかの環境では 2・3 が `Not authenticated` で止まる。

## 1. 月を決める

前の暦の月を `YYYY-MM` にする。今日が 2026-12-02 なら 2026-11。

## 2. Cloudflare を読む

`scripts/finance cloudflare <YYYY-MM>` を回す。出力の JSON は `usd`（その月に使った額、ドル）、`usageUsd`（従量）、`subscriptionsUsd`（定額の契約）、`source` を持つ。止まったら Cloudflare の分は書かず、理由を控える。

## 3. App Store を読む

`scripts/finance app-store <YYYY-MM>` を回す。出力の JSON は `subscribersByDuration`（月末の日の、期間ごとの有料で有効な人数）、`mrrJpy`、`proceedsJpy`（手取り）、`newSubscribers`、`cancellations`、`activeAtStart`（月初めの日の有料で有効な人数）、`daysWithoutReport`（レポートが無かった日）、`source` を持つ。止まったらサブスクリプションの分は書かず、理由を控える。

## 4. 月の行を決める

1. ダッシュボードの `datasets/months` を ArtifactData の get で読み、`version` と `source.url`（`/_blob/<32桁の id>`）を控える。Artifact の read に url とその id を `path` で渡し、months.json（行の配列）を取る
2. その月の行が無ければ、次の行を作る

   ```json
   {"month": "<YYYY-MM>", "anthropic_usd": null, "anthropic_from": "未入力。開発者が Console の nu-tori-production の額を伝える", "proceeds_jpy": 0, "proceeds_from": "サブスクリプションの数字がまだ入っていないので 0 として扱う", "acquisition_hours": null, "acquisition_hours_from": "未入力。開発者がその月に人を得るのに使った時間を伝える"}
   ```

3. あれば、ほかの列を残して、下の列だけを埋める。行は `month` の昇順に並べる
   - 2 が通り、`cloudflare_usd` が null か無いとき: `cloudflare_usd` に `usd`、`cloudflare_from` に「scripts/finance cloudflare <YYYY-MM>（定期のタスク、<今日の日付>）。従量 <usageUsd> ドル + 定額の契約 <subscriptionsUsd> ドル」
   - 3 が通り、`subscriptions_from` が無いとき: `subscribers_by_duration`（そのまま）、`mrr_jpy`、`proceeds_jpy`、`new_subscribers`、`cancellations`、`active_at_start` を出力から書く。`proceeds_from` に「scripts/finance app-store <YYYY-MM>（定期のタスク、<今日の日付>）。Summary Sales Report の Units × Developer Proceeds の合計」、`subscriptions_from` に「scripts/finance app-store <YYYY-MM>（定期のタスク、<今日の日付>）。<source>。レポートが無かった日: Subscription <日数> 日、Event <日数> 日、Sales <日数> 日」。月末の人数と解約率はページが出すので、行には書かない
4. どちらも埋めるものが無ければ、何もせずに終える。二重に書かないため

## 5. 上げる

1. 新しい months.json をスクラッチパッドに書き、Artifact の publish に `url`（ダッシュボード）・`file_path`・`asset: true` を渡して上げる
2. 返った url を、ArtifactData の update で `datasets/months` に書く。中身は `{"source": {"kind": "file", "url": "<新しい url>", "name": "months.json"}, "updated": {"at": "<今の ISO 時刻>", "by": "定期のタスク（<YYYY-MM> の行）"}}`、`if_version` は 4 で控えた `version`
3. 古い asset を Artifact の delete（`url` と、`path` に古い id）で消し、手元の JSON を消す

ページは変えていないので、`data/users/me` の `check` は読まなくてよい。

## 6. 返事

どの月の行に何を書いたか（Cloudflare とサブスクリプションのどちらか）、書かなかったものとその理由、手で入れる数字（Anthropic の額・CAC の時間・予算）は開発者がセッションで伝えると埋まることを、短く書く。金額と人数は書かない。`daysWithoutReport` で月初めか月末の日の Subscription が無いときは、人数が少なく出ているかもしれないと書く。
