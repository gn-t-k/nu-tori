# 本番で起きたときの手順

本番で障害・鍵の漏れ・個人情報の漏えいが起きたとき、費用の知らせが来たときと、アカウントを手で止めるとき、テストユーザーを足す・外すとき（アカウントを削除した人から無料体験の問い合わせが来たときを含む）の手順。決めた経緯は「[障害・鍵の漏れ・個人情報の漏えい・アカウントの停止の手順を決める](https://github.com/gn-t-k/nu-tori/issues/640)」の解決コメント。

告知と、アカウントを止めた印は、仕様「告知と利用の停止」（「[一般公開の準備の決定の索引と、仕様への申し送り](https://github.com/gn-t-k/nu-tori/issues/599)」の仕様の行）で作り、まだ無い。入るまでの手順は、それぞれの節に書く。

リポジトリは公開している（ADR-0010）。起きたことを Issue・PR・コメントに書くときも、アカウント ID、漏れた中身、ユーザーの記録は書かない（`docs/agents/read-sentry.md`・`docs/agents/read-cloudflare.md`・`docs/agents/read-posthog.md` の決まりと同じ）。

## 気づく

- 例外: 本番の知らせ（`docs/agents/production-alerts.md`）
- Worker が丸ごと落ちたとき: Sentry の Uptime のモニター（Developer の枠に1つある）が、本番の `https://api.nu-tori.app/health` を呼び、落ちたら Sentry のメールで知らせる。`/health` は D1 を読めなければ 503 を返す（`server/AGENTS.md` の「デプロイ」）
- 推定の提供元: Anthropic の status のページ（status.anthropic.com）
- 鍵の漏れ: リポジトリの secret scanning と push protection を有効にしている（2026-10-20 に確かめた）。GitHub のメールで知らせが届く
- 委託先の漏えい: Cloudflare・Anthropic・Sentry・PostHog から、それぞれのアカウントのメールに届く
- 費用: Anthropic のワークスペースの知らせと、PostHog の無料枠のメール（下の「費用の知らせ」）

## 障害

1. 直した版を出す（`server/AGENTS.md` の「デプロイ」）。依存の更新で壊れたときは `docs/agents/dependencies.md` の「壊れたときの戻し方」、古いアプリのビルドで困るときは `docs/agents/ios-release.md` の「古いビルドの締め出し」
2. 直した版を出しても記録が元に戻らないときだけ、記録を戻す（下の「記録を戻す」）
3. 1時間を超えて使えなくなりそうなら、ユーザーに知らせる（下の「ユーザーに知らせる」）

### 記録を戻す

| 置き場 | 中身 | 戻し方 |
|---|---|---|
| Durable Object | 記録の全部（アカウントごとに1つ） | PITR で過去 30 日の任意の時点に戻せる。呼ぶ経路は今は無く、要るときに足す。戻したことも取り消せる |
| D1 | アカウント、セッション、暗号化した Apple の認可 | `wrangler d1 time-travel restore` で過去 30 日に戻せる。戻した時点よりあとに作ったアカウントは D1 から消え、Durable Object の記録だけが残る |
| R2 | 写真の縮小版 | 戻せない。バックアップも取らない（写真は推定のあとは見せるだけで、写しを増やさない） |

調べた事実は `docs/research/server-deploy.md` の「消去と復元」。

### 推定の提供元が止まったとき

別の提供元に切り替える仕組みは持たない。止まっているあいだ、推定は断念になり、返事は作れない（`docs/agents/server-llm.md` の「推定」と「返事」）。

1. Anthropic の status のページで止まっていることを確かめる
2. 1時間を超えそうなら、ユーザーに知らせる
3. 戻ったら、断念した食事の推定は「推定をやり直す」でやり直し、断念した料理の推定と作れなかった返事は送り直してもらうよう知らせる

上限に届くかクレジットが尽きたときも、推定と返事が止まる（`docs/agents/server-llm.md` の「鍵と提供元」）。下の「費用の知らせ」に進む。

### ユーザーに知らせる

全員への告知と、`nu-tori.app` の告知のページの両方に出す。アプリが開けない障害でも、ページなら読める。

告知の仕組みが入るまでは、`nu-tori.app` だけに出す。告知のページ（`https://nu-tori.app/announcements`）には、告知のファイルを1つ足して main に入れれば出る（足し方は `site/AGENTS.md` の「告知を足す」。`deploy-site.yml` が出す）。

## 費用の知らせ

本番の費用の上限は、ふだんの使い方では届かない止め金で、人が増えたことは知らせで追う。決めた経緯は「[公開の規模に合わせて、提供元と観測の道具の費用の上限を決める](https://github.com/gn-t-k/nu-tori/issues/636)」の解決コメント。

| 道具 | 上限と知らせ | 届いたとき |
|---|---|---|
| Anthropic（ワークスペース `nu-tori-production`） | 月の上限 $300。知らせは $50・$100・$200（1人の月の中央値で、約20・40・75人分）。前払いのクレジットは「$30 を下回ったら $100 まで」自動で補充する。組織は Scale の段階で、段階の上限（月 $200,000）には届かない。月の上限と知らせの額は、開発者が 2026-11-18 に Console で確かめた | 上限に届くか残高がゼロになると、API が HTTP 400 を返す。翌月か、上げるか補充するまで、全員の推定が断念になり、返事も作れない |
| Sentry | 無料のプラン（エラー月 5,000 件）。spike protection をオンにしている | 超えた分は捨てられ、請求されない。その月の残りのエラーが見えない |
| PostHog | 無料のプラン（出来事が月 100 万件）。カードは登録していない | 超えた分は永久に捨てられる。無料枠の 80% と 100% でオーナーにメールが届く |

### Anthropic の知らせが来たとき

1. 本番の PostHog で、使っている人の数と1人あたりの推定と返事の回数を見る（`docs/agents/read-posthog.md`）
2. 人数のわりに回数が多い、または一部のアカウントに偏っていれば、不具合か使われ方を疑う。不具合なら「障害」、利用規約に反する使い方なら「アカウントを手で止める」に進む
3. 見込みどおりに人が増えていて、次の知らせか上限に月内に届きそうなら、上限を上げる。止め金の額は開発者が1か月で失ってよい額なので、上げる額は開発者が決める。知らせも、約何人分かで読める額に並べ直す

上限に届くか、補充が失敗してクレジットが尽きて止まったときも同じ順で見て、動くように戻したら「推定の提供元が止まったとき」の 3 を行う。

補充が失敗したとき（カードの期限切れなど）は、Anthropic の Console の請求のページで支払い方法を直し、クレジットを買って戻す。

### Sentry と PostHog の枠

- Sentry: 毎月エラーの枠に届くようになったら、Team のプラン（月 $29、エラー月 5 万件）に上げるかを決める
- PostHog: 無料枠の 80% のメールが来たら、カードを登録して請求の上限（billing limit）を付けるかを決める。PostHog の数字は、推定と返事の原価と1日の回数の上限の見直しに使うので、捨てられると困る

## 鍵が漏れたとき

1. 下の表で、その鍵の入れ替え方を見る。順は、新しい値を置く → 動くことを確かめる → 古い値を無効にする
2. 漏れていたあいだに、その鍵で個人データを読めたおそれがあれば、「個人情報が漏えいしたとき」に進む（表の「漏れたときの危険」に「読める」とあるもの）

| 鍵 | 置き場 | 発行するところ | 漏れたときの危険 | 入れ替えるときの注意 |
|---|---|---|---|---|
| `CLOUDFLARE_API_TOKEN` | GitHub の Environment `development` と `production` | Cloudflare の API Tokens | 大きい。Worker を書き換えられ、本番の記録を読める | 同じ権限（`server/AGENTS.md` の「デプロイ」）で作り直す。入れ替えたら Cloudflare の監査ログで、漏れていたあいだの操作を見る |
| `APPLE_PRIVATE_KEY`・`APPLE_KEY_ID` | Worker（両方の環境） | Apple Developer の Keys（Sign in with Apple） | このアプリの名前で Apple の認可を交換・取り消す要求を作れる | 新しい鍵を作る → 両方の環境で2つを同時に替える → 開発用でサインインとアカウントの削除を確かめる → 古い鍵を失効させる。古い鍵を先に失効させると、サインインとアカウントの削除が 500 になる。保存済みの Apple の認可が新しい鍵で取り消せるかは確かめていないので、入れ替えたあとに本番のアカウントの削除が Sentry に失敗を出さないか見る |
| `APPLE_REFRESH_TOKEN_KEYS` | Worker（両方の環境） | 自分で作る 32 バイトの乱数 | D1 と一緒に漏れると、Apple の認可を読める | `版:鍵` の並びの末尾に新しい版を足す。保存とサインインのたびに新しい版で書き直されるが、古い行を暗号化し直す仕組みは無い。古い版を消すと、その版の行のアカウントの削除が止まるので、消すときは暗号化し直すスクリプトを書いてから |
| `APPLE_SUB_HASH_KEYS` | Worker（両方の環境） | 自分で作る 32 バイトの乱数 | D1 と一緒に漏れると、Apple の sub を試して、無料体験を使った Apple ID か（退会した人か）を確かめられる | `版:鍵` の並びの末尾に新しい版を足す。退会のときに新しい版で書き、サインインのときは残っている版の全部で引く。古い行は元の sub が無く書き直せないので、古い版は消さない。消すと、その版で残した人が退会して作り直したアカウントで、また無料体験を受けられる |
| `ANTHROPIC_API_KEY` | Worker（環境ごとのワークスペースのキー）と、外食サーバーの本体の Worker（外食サーバー専用のワークスペースのキー。無ければ、知らない店の見分けと、表の調べものだけが止まる） | Anthropic の Console | 費用を使われる | 新しいキーを置いてから古いキーを無効にする |
| `POSTHOG_PERSONAL_API_KEY` | Worker（本番だけ） | PostHog の個人の API キー（`person:write`） | 利用の数の人を消せる・読める | 新しいキーを置いてから古いキーを消す。無効なキーのあいだは、アカウントの削除が 500 になる |
| `BETTER_AUTH_SECRET` | Worker（両方の環境） | 自分で作る乱数 | アプリのセッションは、この値では守っていない。プラグイン（Claude や ChatGPT からの接続）の署名の鍵（D1 の `jwks`）をこの値で暗号化しているので、D1 と一緒に漏れると、プラグインのアクセストークンを偽造して記録を読み書きできる | 替えてから D1 の `jwks` の行を消す（古い鍵は読めなくなり、次の要求で作り直される）。アプリのセッションは切れない。プラグインは、トークンの更新か、つなぎ直しが要る |
| `E2E_SIGN_IN_SECRET` | 開発用の Worker と、GitHub の Environment `development` | 自分で作る 32 文字以上の乱数 | 開発用の環境に誰でもアカウントを作れる（本番には置かない） | 2か所を同じ値に替える。食い違うと `main-flow-on-development` が 401 で落ちる |
| `EATING_OUT_STOP_KEY` | 外食サーバーの開発者の入口の Worker（両方の環境）。`scripts/eating-out` を使う Mac のキーチェーンと、環境 `nu-tori` の `NU_TORI_EATING_OUT_STOP_KEY_DEVELOPMENT`・`NU_TORI_EATING_OUT_STOP_KEY_PRODUCTION` | 自分で作る 32 バイトの乱数（`scripts/eating-out-keys-wizard`） | 外食サーバーを止められ、店の値を消せる・取り消せる（記録は続けられる） | Mac で `scripts/eating-out-keys-wizard` を回し、作り直すほうを選ぶ。`scripts/eating-out resume` で、知らないうちに止められたものを再開する。取り消された表は、`erase`、`resume shop`、`register` の順に打って戻す（`erase` は、その店のほかの表も消す） |
| `EATING_OUT_GROW_KEY` | 外食サーバーの開発者の入口の Worker（両方の環境）と、Mac のキーチェーンだけ | 自分で作る 32 バイトの乱数（`scripts/eating-out-keys-wizard`） | `EATING_OUT_STOP_KEY` でできることの全部と、店に頼まれて止めたものの再開と、店の表の登録 | Mac で `scripts/eating-out-keys-wizard` を回し、作り直すほうを選ぶ。覚えの無い再開と登録を見て戻す。頼まれて止めた店は `scripts/eating-out stop` をもう一度打つと、再開されていたときだけ止まり直す。登録された店は `scripts/eating-out stop-all --dry-run` に並ぶので、覚えの無い店を `erase` で消す |
| `DEPENDENCY_APP_PRIVATE_KEY` | GitHub の Environment `dependency-updates` | このリポジトリ用の GitHub App の設定 | リポジトリに書ける | 新しい秘密鍵を作って置いてから、古い秘密鍵を消す |
| `NU_TORI_SENTRY_READ_TOKEN` | GitHub の Environment `production-alerts` と、エージェントの環境 | Sentry の個人のトークン | 本番の例外を読める | 作り直して両方に置く |
| `NU_TORI_SENTRY_RESOLVE_TOKEN` | GitHub の Environment `production-alerts` だけ | Sentry の個人のトークン | 本番の例外を読め、課題を解決・アーカイブ・統合できる（課題を消すのは `event:admin` が要るのでできない） | 同じスコープ（`docs/agents/production-alerts.md`）で作り直して置く。入れ替えたら Sentry の課題の履歴で、漏れていたあいだに状態を変えられた課題が無いか見る |
| `SENTRY_AUTH_TOKEN` | Xcode Cloud のワークフローの Environment | Sentry の組織のトークン | dSYM を上げられる | 作り直して置く |
| `NU_TORI_ASC_LISTING_*` | `docs/agents/app-store-listing-sync.md` | App Store Connect のチームのキー（役割 Marketing） | 掲載情報を書き換えられ、版を作る・ビルドを含まない提出を審査に出す・App 内課金を作るができる（版を審査に出す・公開するはできない） | `scripts/app-store-connect-listing-key-wizard` で作り直して置き、古いキーを Users and Access の Team Keys で Revoke する。入れ替えたら、`scripts/app-store-connect-listing diff` で掲載情報が正本から外れていないか見る |
| `NU_TORI_ASC_RELEASE_*` | Mac と環境 `nu-tori`（GitHub には置かない。`docs/agents/ios-release.md` の「鍵」） | App Store Connect のチームのキー（役割 App Manager） | 版を作り、ビルドを選び、審査に出し、公開でき、価格と配信・App のプライバシーの答え・利用者（Developer・Marketing）も変えられる | `scripts/app-store-connect-release-key-wizard` で作り直して置き、古いキーを Users and Access の Team Keys で Revoke する。入れ替えたら、Draft Submissions と版の状態、Pricing and Availability、Users and Access に、漏れていたあいだの覚えの無い変更が無いか見る |
| エージェントが読む値（`NU_TORI_ASC_*`（`NU_TORI_ASC_LISTING_*` と `NU_TORI_ASC_RELEASE_*` を除く）、`NU_TORI_CLOUDFLARE_READ_TOKEN`、`NU_TORI_CLOUDFLARE_EVALS_*`、`NU_TORI_POSTHOG_READ_KEY`、`NU_TORI_ANTHROPIC_API_KEY`） | `docs/agents/read-*.md` の、それぞれを読む文書と `docs/agents/server-llm.md` の「鍵と提供元」 | App Store Connect、Cloudflare、PostHog、Anthropic の Console | TestFlight のフィードバック、本番のログ、利用の数、評価の写真を読める。App Store Connect の鍵はフィードバックを消せ、評価の写真の鍵は評価の写真と正解の JSON を消せる。評価の鍵は評価のワークスペース（`nu-tori-evals`）の費用を使われる | 作り直して、置き場の列の文書・節にある置き場に置く |
| `APPLE_TEAM_ID`（両方の環境）、`POSTHOG_PROJECT_ID`（本番だけ） | Worker | Apple Developer のチーム、PostHog のプロジェクトの設定 | 小さい。秘密でない識別子で、鍵と組にならなければ何もできない | 替えない。チームやプロジェクトを替えたときだけ置き直す |
| Sentry の DSN（`SENTRY_DSN` と iOS）、PostHog のプロジェクトの token（`POSTHOG_PROJECT_TOKEN` と iOS） | Worker（`SENTRY_DSN` は、外食サーバーの本体と開発者の入口にも置く。無ければ、外食サーバーの知らせだけが止まる）と `ios/NuTori/Observability/ObservabilityKeys.swift` | Sentry と PostHog のプロジェクトの設定 | 小さい。アプリに入れて配る値で、偽の出来事を送られるだけ | 偽の出来事で困ったときだけ替える。iOS は新しいビルドが要り、古いビルドは古い値に送り続ける |

エージェントの環境・Mac・Xcode Cloud に秘密の値を足したら、この表に行を足す（Worker とワークフローの値は `scripts/check scripts` が確かめる）。

## 個人情報が漏えいしたとき

個人情報保護法 26 条の報告と本人への通知。個人で運営していても例外は無い。事実は個人情報保護委員会のガイドライン（通則編）の 3-5 と、同 Q&A の 6 章。

### 報告するか

漏れた「おそれ」があれば報告する側に倒す。確証が無くても、窃取の痕跡や、委託先・公的機関からの根拠のある連絡があればおそれに当たる。次のどれかに当たれば報告する（施行規則 7 条）。

- 不正アクセスなど、不正の目的によるおそれがある（人数にかかわらない。委託先や使っているサービスへの不正アクセスも含む）
- 本人が 1,000 人を超える（数えられないときは、最大で超えうるなら）
- 要配慮個人情報を含む。本人が入れた体重・体脂肪率・食事・kcal は当たらない。会話の文章は病名や受診の事実を含みうるので、会話が漏れたおそれがあれば、含むものとして扱う
- 財産の被害が起きうる

保存の暗号化は Cloudflare が鍵ごと持つので、高度な暗号化で報告が要らなくなる場合（Q&A 6-19）には頼らない。

### 期限

| 何を | いつまでに | 法の定め |
|---|---|---|
| 速報 | 知った日から 3 日以内 | 速やかに（目安は概ね 3〜5 日） |
| 確報 | 知った日から 30 日以内。不正の目的によるおそれがあれば 60 日以内 | 規則 8 条 2 項 |

知った日を 1 日目に数え、土日と祝日も数える。委託先から連絡を受けたときは、受けた日が知った日になる。報告は個人情報保護委員会のホームページの報告のフォームから出す。速報は、そのとき分かっていることだけでよい。

### 本人に知らせる

漏れたおそれのある本人のアカウントに告知を出し（告知の仕組みが入るまでは公表だけになる）、あわせて `nu-tori.app` の告知のページに公表する。公表は、告知のファイルを1つ足す形で出す（`site/AGENTS.md` の「告知を足す」）。問い合わせ先（`support@nu-tori.app` とフォームのあるサポートのページ）は、告知のページが告知の下に足す。メールアドレスを持たないので公表だけで足りる道もあるが、アプリで届けられるのに公表だけにするのは、通知が困難とは言いにくい。

知らせる中身は、何が起きたか、漏れた項目、原因、起きうる二次被害、ユーザーが自分でとれること。公表には特定の個人が分かることを書かない。

## アカウントを手で止める

利用規約の「禁止すること」をしたアカウントを止めるとき。利用規約はまだ公開していない。中身は「[利用規約と特商法の表記の中身を決める](https://github.com/gn-t-k/nu-tori/issues/593)」の解決コメントにあり、「利用の停止」の項には、知らせたうえで止めることがある、とだけある。

### 今の手順

止めた印が無いので、できるのはセッションを消すことだけ。その人はすぐ締め出されるが、Apple でサインインし直せば戻れる。

1. そのアカウントの `session` の行を消す（`wrangler d1 execute nu-tori-production --remote --env production --command "<SQL>"`）
2. 同じ人がサインインし直して同じことを繰り返したら、仕様「告知と利用の停止」を先に進めるよう、開発者に伝える

### 仕様「告知と利用の停止」が入ったあとの手順

1. 止める前に、そのアカウントに告知を出す（理由と止める日）。被害が広がっていて急ぐときは、2 を先にして、止めたあとに知らせる
2. D1 の `user` の行の `banned` を立て、そのアカウントの `session` の行を消す。`banned` だけでは今のセッションが使えるままになり、セッションを消すだけではサインインし直せば戻れるので、両方する
3. その人がサインインし直すと断られ、アプリが利用を止めたことと問い合わせ先を出す
4. 解くときは `banned` を戻す

止めてもサブスクリプションは止まらない。解約は本人が行い、返金は Apple の手続きに任せる。

## テストユーザーを足す・外す

開発者と手伝いの人が払わずに使うアカウントは、D1 の `test_users` に行を足して、いつもサブスクリプション中と同じに扱う。管理画面は無いので、`wrangler d1 execute` で書く（開発用は `nu-tori-development` で `--env production` を付けない）。

1. アカウント ID（`user` の `id`）を、その人のサインインした時刻などから `user` の表で確かめる
2. 足す: `wrangler d1 execute nu-tori-production --remote --env production --command "INSERT INTO test_users (account_id) VALUES ('<アカウント ID>')"`
3. 外す: `wrangler d1 execute nu-tori-production --remote --env production --command "DELETE FROM test_users WHERE account_id = '<アカウント ID>'"`

旗の変化は、端末が次に変更を取りに来たときに届く。取りに来た要求が、今の状態と最後に帳簿に載せた状態を比べて変更を足すため（#881）。端末はアプリを前に出したときに取りに来る。退会すると行は消える（CASCADE）。

### 間違ってアカウントを削除した人に、無料体験の残りを渡す

無料体験の途中でアカウントを削除し、同じ Apple ID で作り直した人から問い合わせが来たら、作り直したアカウントをテストユーザーにして、残りの日数のあとに外す。作り直したアカウントは無料体験が無く、最初からサブスクリプション切れになるため（「[仕様: 課金](https://github.com/gn-t-k/nu-tori/issues/647)」の作り直したアカウント）。`free_trial_usages` の行は消さない。消すと、退会と作り直しで無料体験を受け直せるようになり、審査の人に切れの状態を見せる道（`docs/agents/ios-release.md` の「審査の人への返事の下書き」）も壊れる。

1. 前のアカウントの無料体験の最後の日を、サーバーの `computeFreeTrial`（`server/src/subscription/domain/compute-free-trial/`）の数え方で出し、その日までを渡す。数え始めのアカウントを作った日は本人の申告で決める。前のアカウントの行は消え、`free_trial_usages` に時刻は無いので、サーバーで確かめる手は無い
2. 上の手順で、作り直したアカウントの行を `test_users` に足す
3. 同時に、外す日を題に入れた Issue（「テストユーザーから外す（<アカウント ID の先頭8文字>、<外す日>まで）」）を `ready-for-human` で作る。外し忘れると払わずに使い続けられるため。本文にはアカウント ID を書かず、D1 の `test_users` で先頭8文字から引く（公開リポジトリのため）
4. 本人に、使える日の終わりと、そのあとはサブスクリプションに入ると使い続けられることを返す。旗は上の段落のとおり次に取りに来たときに届くので、返事に「アプリを開き直すと使えるようになります」と添える
5. 外す日が来たら上の手順で外し、Issue を閉じる

**Why:** オファーコード（App Store Connect のサブスクリプションの無料期間）は、残りの日数ちょうどを渡せず、支払いの登録が要り、期間のあとに自動で更新される。アプリの改修なしに残りの日数ちょうどを渡せるのは、テストユーザーだけだった（#854）
