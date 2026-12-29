# 記録の無い日が多い食事の質問

朝・昼・夜のどれかの記録が無い日が多いユーザーに、月曜の週の見直しと一緒に、食べないことが多いかの質問が1つ届く。答えると、その食事が無い日の数え方が変わる。

## Sub-features

- `missing-meal-ask` 月曜に、記録の無い日が多い食事の質問が届く
- `missing-meal-answer` 答えが質問に付き、答え直せる。省くと選んでいないに戻る
- `missing-meal-skipped-time` 「食べないことが多い」と答えた食事が、いつもの食事の時刻から外れる

## How to get to it (user POV)

- 目標を立てて（[目標の設定](./goal-setup.md)）、朝と夜だけを2週間記録する（[食事の記録と推定](./meal-estimation.md)）。端末は月曜のあと `GET /v1/sync/changes` で `missing_meal_question` を取りに行く
- 週の振り返りのカードの下の「食べないことが多い」「書き忘れが多い」「変える」、アカウントの画面の「あなたについて覚えること」の「記録が無い日の数え方」。端末は `answer_missing_meal_question` を送る

## Driving it with verify-server

Preconditions:

- `$D sign-in "$run" missing` で作ったアカウント

- **聞く・答える・数え方。** 週をまたぐので手元で通さない。`cd server && pnpm exec vitest run src/missing-meal-question` が、作りものの時計で本物の Durable Object を通して確かめている
- **知らない質問への答え。** `$D push "$run" missing "[{\"type\":\"answer_missing_meal_question\",\"questionId\":\"$($D uuid)\",\"answer\":\"skipped\"}]"` を送る。`rejected` で、理由は `record_not_found`

## Gotchas

- 週の見直しが走る要求の1つ前の同期の要求の版が 2.0.0 より前なら聞かない（上げて一度同期したあとの月曜から聞く）。`device.sh` はそれより前の版を送るので、`$D pull` では質問が届かない
