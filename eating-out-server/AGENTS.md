# eating-out-server

お店が公表する栄養の値を返す「外食サーバー」。`server/AGENTS.md` の「層」と、`docs/agents/languages/typescript.md`・`docs/agents/table-design.md` に従う。ここには、この置き場だけの決まりを書く。

- **店の名前、URL、集めた値を、コード・テスト・コミット・PR・Issue・ログに書かない。** リポジトリが公開で、頼まれたらすぐやめられるようにするため。テストの店と品は「テスト食堂」のような作り物、ドメインは `*.example` にする
- nu-tori の Worker と分けるのは、店に頼まれたとき、記録に触れずに止める・消すためと、利用者の記録を店のサイトや AI の近くに置かないため
- Worker は、本体と、開発者の入口と、店のサイトを取って読むものに分ける。本体（`src/`）はインターネットに出さず、つなぎ（service binding）だけで呼ぶ。開発者の入口（`developer-worker/`）は、鍵を確かめて本体を呼ぶだけにする。店のサイトを取って読む Worker（`source-worker/`）を分けるのは、大きなページや PDF で時間とメモリを使い切っても、本体の検索と停止を巻き込まないため
- サーバーが AI を呼ぶのは、知らない呼び名がどの店かを見分けるときと、値の無い店か表の変わった店の表を、公式のサイトから探して読むときだけにする。表を調べるのは、`cloudflare.config.ts` の `menuResearch` が `"true"` の環境で、鍵があるときだけ。切ってある環境では、表の文字を行に書き出すのは `scripts/eating-out` を使う Mac の側で行う
- 表を調べ始めるかは `src/durable-object/create-menu-research.ts` だけで決める。スイッチと鍵は `src/anthropic/create-menu-researcher/` だけで見て、切ったら、始まった調べものも次の AI を呼ぶ前に止める。費用の上限は `src/domain/research-limits.ts`、AI の単価は `src/domain/compute-ai-cost/` に置く
- AI の答えも、店のページの文も信じない。開く URL は、検索の結果か開いたページのリンクにあったものだけにし、書かれた行は、元のページと照らして（`src/domain/judge-read-rows/`）通ったものだけを値にする
- 表の読み方か照らし方を変えたら、`src/domain/reader-version.ts` の `readerVersion` を上げる
- 本体の entrypoint も分ける。使う側に渡す `EatingOut` に止める・消す・増やす操作を足さず、`DeveloperOperations` に足す
- Durable Object は、値（`CatalogDurableObject`）と停止（`StopsDurableObject`）に分ける。値を前の時点に戻しても、止めたことが消えないようにするため
- 止まっているかの判定は `src/durable-object/read-stops.ts` だけで作る。値を返す前、取りに行く前、AI に聞く前、値を書く前に見る
- 止める・消す・取り消す・再開するのは `scripts/eating-out`（使い方は引数なしで出る）。コマンドが効かないときは、`cloudflare.config.ts` の `allStopped` の、止める環境を `"true"` にして出す。`erase` が消すのは値と、確かめた記録と、調べている途中の結果だけで、店の名前・呼び名・ドメインは、止めた店を見分け直すために残す
- Sentry に知らせるのは、想定していない例外（`reportException`）と、`src/observability/report-problem.ts` の `Problem` だけにする。店ごとの失敗、停止、robots.txt の断りは知らせない。例外の文には店の名前や URL が入るので、送るのは例外の種類と場所だけ（`src/observability/create-sentry-options.ts`）、捕まえた例外のログに書くのは種類・SQLite の符号・場所だけ（`reportException`）にする。捕まえずに投げた例外は、Workers が文ごとログに残す
- 時間のかかる裏の作業は、Cloudflare Workflows（`src/workflow/`）に載せ、`startWorkflow` で始め、中を `runBackgroundWork` で書く。長く待つ段は、その途中で Durable Object が動き直しても続けられるように、`getCatalogDurableObject` を呼ぶたびに使う
- Workflow の params、段の返り値、段から投げた例外の文は Cloudflare に残る。店の名前・URL・ホストを入れず、id と時刻と数と結果の種類だけを渡し、要る値は段の中で Durable Object とやりとりする（RPC の引数と返り値は残らない）。店のサイトや AI の呼び出しの例外は、結果の種類に直さない。段の外に出すと、`reportAndThrow` が知らせてから店の情報を含まない文で投げ直し、段のやり直しが働く。店の名前を書く Durable Object のメソッドの例外は、やり直しても同じなので、その場で `reportException` に渡して結果の種類に直す
