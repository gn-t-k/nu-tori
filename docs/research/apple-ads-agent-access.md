# エージェントが Apple Ads の数字を読むだけで取る

調査日: 2026-11-28
対象: エージェントが Apple Ads（App Store の検索広告。旧 Apple Search Ads）の数字を「読むだけ」で取る道。形は `scripts/app-store-connect` と同じく、Node のスクリプト `scripts/apple-ads` に鍵の読み方と認証を閉じ、MCP には置かない。お金の使い方を変える操作（予算・入札・停止・推奨の適用）は作らない。問いは (1) 読むだけの役割、(2) 認証、(3) レポートの口と指標、(4) キーワードの人気度と推奨キーワード、(5) レート制限、(6) 読むだけの役割でレポートが通るか、(7) キャンペーンも支払いも無いアカウントで何ができるか。前の調査は `docs/research/app-store-connect-agent-access.md`（同じ形のスクリプトの考え方。重なる所はそちらを指す）、`docs/research/competitor-app-store-listings.md`（検索人気度はアカウントの中でしか見られない、と書いた調査）

> **確認の方法と限界**
> - Apple の文書は developer.apple.com の DocC の JSON（`https://developer.apple.com/tutorials/data/documentation/<パス>.json`）で本文を読んだ。旧 API は `apple_ads/…`、新しい API は `apple-ads-platform-api/…` の下にある。旧 URL の `apple_search_ads.json` は 404 で、中身は `apple_ads` に移っている（2026-11-28）。
> - Apple Ads のヘルプは `ads.apple.com/app-store/help/…` の HTML を読んだ（`ads.apple.com/help/…` はそこへ転送される）。ページの一覧は `https://ads.apple.com/app-store/sitemap.xml` で引いた。
> - Apple の Node のクライアントは npm の登録簿（registry.npmjs.org）のメタデータだけを読んだ。GitHub のリポジトリ（apple/apple-ads-platform-api-node）は、このセッションの GitHub の proxy が通さず**取得できず**、中身は読んでいない。
> - 本文で確かめた主張は【本文で確認 XX】、本文から推し量ったものは【本文からの読み取り】、探しても記述が無かったものは【本文を探したが記述なし】と書き、短い英語の原文を添える。XX は末尾の出典一覧の記号。鍵なしで API とトークンの口に投げた結果は【観察】と書く。
> - **Apple Ads のアカウントは無く、何も動かしていない**（API ユーザーも鍵も作っていない）。秘密を使わずに、鍵なしの GET が 401 を返すこと、でたらめの client_id でトークンを求めると 400 `invalid_client` が返ることだけ確かめた【観察】。二次情報（ブログ、記事、SNS）は使っていない。

## 結論の要約

- **いちばん大事なこと: 問いに挙げた Campaign Management API（`api.searchads.apple.com/api/v5`）は非推奨で、2027-01-26 に止まる。** 後継は **Apple Ads Platform API 1.0**（2026年8月公開、`https://api.ads.apple.com/v1/`）。今から作る `scripts/apple-ads` は、はじめから Platform API に向ける。v5 に向けると2か月で動かなくなる【本文で確認 CM-OA, PA-CL】。v5 の最後の版は 5.6（2026年6月）【本文で確認 CM-CL】
- **1. 読むだけの役割はある。** 「API Account Read Only」（アカウント全体を読むだけ）と「Limited Access: API Read Only」（キャンペーングループの中を読むだけ）。作るのは Account Admin で、User Management から招き、招かれた人が Apple Account で受けてから、自分で Account Settings > API に公開鍵を上げる【本文で確認 H-INV, H-API, PA-ACL】。**勧める役割は API Account Read Only**
- **2. 認証**は v5 と Platform API で同じ。ES256 の鍵を openssl で作り、公開鍵を画面に上げると `clientId`・`teamId`・`keyId` が出る。client secret は JWT（`iss`=teamId、`sub`=clientId、`aud`=`https://appleid.apple.com`、`iat`、`exp` は 180 日未満、ヘッダーに `alg: ES256`・`kid`=keyId）。`https://appleid.apple.com/auth/oauth2/token` に `grant_type=client_credentials`・`scope=searchadsorg` で POST し、1時間（3600 秒）のアクセストークンを得る【本文で確認 PA-OA】。違うのは文脈のヘッダーで、v5 は `X-AP-Context: orgId=`、Platform API は **`X-AP-Context: adAccountId=`**。`GET /v1/me`（userId・orgId）と `GET /v1/acls`（読める広告アカウントと役割）はヘッダーなしで呼べ、`acls` で adAccountId を得る【本文で確認 PA-ACC】
- **3. レポートの口はすべて POST**（`/v1/reports/apps/{campaigns|adgroups|ads|keywords|searchterms}/query`）。それどころか Platform API は**一覧の取得も全部 POST の `/query`** で、"The API performs all querying via POST requests to `/query` endpoints, not GET with query parameters"【本文で確認 PA-CALL】。だから「GET だけ」の決まりは成り立たず、**「送ってよい（メソッド, パス）の許可リスト」**に書き換える。POST は `/query` で終わるパスだけ、かつ `/apply`・`/dismiss`・`bulk-*`・作成の口は通さない（下の「スクリプトの決まりの書き方」）。指標は `impressions`・`taps`・`ttr`・`localSpend`・`cpt`（v5 の avgCPT）・`cpm`・`tapInstalls`・`tapInstallCPI`（v5 以前の avgCPA）・`tapInstallRate`（v5 以前の conversionRate）・`totalInstalls` ほか。粒度は `HOURLY`・`DAILY`（90 日以内の幅）・`WEEKLY`（14 日以上）・`MONTHLY`（90 日以上）。検索語レポートは時刻帯 `ORTZ` だけ、`HOURLY` 不可、少ない語は "suppressed or aggregated"【本文で確認 PA-REP, PA-ST, PA-MET】
- **4. キーワードの人気度は API で取れる（Platform API から）。** `POST /v1/insights/apps/search-term-popularity/query` が国・ジャンルごとの検索語に `searchPopularity1to5`（"Matches the Search Popularity metric displayed in Campaign Management"）と 1〜100 の値を返す。インプレッションシェア（`/v1/insights/apps/impression-share/query`）の行にも `searchPopularity1to5` がある。推奨キーワードは `POST /v1/suggestions/keywords/query`（`text` と 0〜100 の `popularity`）【本文で確認 PA-INS, PA-POP, PA-IS, PA-SUG】。v5 にはインプレッションシェアのカスタムレポートの `searchPopularity`（1〜5）はあるが、検索人気度を単独で引く口と推奨キーワードの口は無い【本文を探したが記述なし CM0】
- **5. レート制限の数は文書に無い。** Platform API は毎回の応答に `RateLimit-Limit`・`RateLimit-Remaining`・`RateLimit-Reset` を付け、超えると 429 `rate_limit_exceeded` と `Retry-After` を返す。2 秒から倍にして最大 16 秒で待てと書く【本文で確認 PA-RL】
- **6. 読むだけの役割でレポートの POST が通る、と明言する文は無い。** ただ、Apple は読むだけの役割を「View reporting and data … with read only permission」と書き、レポートと一覧を POST でしか出していないので、通ると読むのが自然【本文からの読み取り】。同じ理由で、**推奨の適用（`/v1/recommendations/daily-budgets/apply` は日予算を書き換える）を読むだけの役割が断るか**も文書に無い。だから役割だけに頼らず、スクリプトの許可リストでも止める
- **7. キャンペーンも支払いも無いアカウント**: 支払いが無くてもキャンペーンは作れ、走らないだけ（v5 の `paymentModel` は空文字がありうる。"If you don't select a payment model, you can still create campaigns"）。Platform API の組織と広告アカウントには `NO_PAYMENT_METHOD_ON_FILE` で `INACTIVE` になる状態がある【本文で確認 CM-ACL, PA-ORG】。ここから「支払いが無くても組織は存在し、API が読める」と推せるが、**API ユーザーと鍵が作れるか、レポートが空で返るかの明言は無い**【本文を探したが記述なし】。広告アカウントが1つも無ければ `acls` は空で、ほとんどの口が要る `adAccountId` が得られない【本文で確認 PA-ACC】。レポートは `EMPTY_METRICS` を付けないと「指標のある行だけ」を返すので、キャンペーンが無ければ行は空になる見込み【本文からの読み取り PA-REQ】

## 前提: 2026-11-28 時点の版

| 問い | 答え | 確かさ | 出典 |
|---|---|---|---|
| 旧 API の名前と版 | Apple Ads Campaign Management API 5。最後は 5.6（2026年6月、生涯予算の廃止）。5.5（2026年2月）で Maximize Conversions | 本文で確認 | CM-CL |
| 旧 API の終わり | "The Apple Ads Campaign Management API is deprecated and will be sunset on January 26, 2027. Use the Apple Ads Platform API instead."（v5 のどのページの冒頭にもある） | 本文で確認 | CM-OA, CM-CALL |
| 新しい API | Apple Ads Platform API。"API 1.0 is the current version." "Released in August, 2026"。App Store と Apple Maps の広告を1つの REST で扱う | 本文で確認 | PA-CL, PA0 |
| 新しい API のホスト | `https://api.ads.apple.com/v1/` | 本文で確認 | PA-CALL |
| Apple のクライアント | Swift・Python・Java・Node.js。トークンの取り直しもする（"handle the OAuth token lifecycle"） | 本文で確認 | PA-LIB |
| Node のクライアントの中身 | npm の `@apple/apple-ads-platform` 1.117.0（2026-10-13）、MIT、依存は `axios`・`jsonwebtoken`・`agentkeepalive`。最初の版は 2026-08-14 | 登録簿で確認 | NPM |
| Apple Ads のヘルプが指す API | 「Use the Apple Ads Platform API」。ヘルプはもう Platform API だけを案内している | 本文で確認 | H-API |

**v5 と Platform API の違い（スクリプトに効くもの）**

```mermaid
flowchart LR
  T["トークン<br/>appleid.apple.com/auth/oauth2/token<br/>（両方同じ）"] --> V5
  T --> PA
  subgraph V5["v5（2027-01-26 に停止）"]
    A1["api.searchads.apple.com/api/v5"] --> A2["X-AP-Context: orgId="]
    A2 --> A3["GET /campaigns など一覧は GET<br/>レポートは POST /reports/..."]
  end
  subgraph PA["Platform API 1.0"]
    B1["api.ads.apple.com/v1"] --> B2["X-AP-Context: adAccountId="]
    B2 --> B3["一覧もレポートも POST /.../query<br/>GET は1件の取得と /me /acls など"]
  end
```

## 問い1: 読むだけの役割で API ユーザーを作れるか

| 問い | 答え | 確かさ | 出典 |
|---|---|---|---|
| API の役割（ヘルプ） | アカウント全体: **API Account Manager**（"Manage all campaigns across the Apple Ads account with read and write capabilities, and view reporting through the API"）、**API Account Read Only**（"View reporting and data across the Apple Ads account with read only permission"）。キャンペーングループの中だけ: **API Read & Write**、**API Read Only**（"View reporting and data for the campaign group through Apple Ads or the API"） | 本文で確認 | H-INV |
| API でない役割 | Account Admin（設定・レポート・キャンペーン・利用者・支払い・"third-party API integration"）、Account Finance、Account Read Only、Campaign Group Manager、Read & Write、Read Only、Link Accounts | 本文で確認 | H-INV |
| API が返す役割の名前と意味 | `Admin`（"Full read and write access to the ad account"）、`API Account Manager`（"Full read and write access"）、`API Account Read Only`（"Read-only access to all resources"）、`Limited Access: API Read & Write`、`Limited Access: API Read Only`（"Read-only access to a limited resource set"） | 本文で確認 | PA-ACL |
| 役割は API で変えられるか | 変えられない。"An API Account Manager assigns roles through the Apple Ads UI, and you can't set or change them via the API." | 本文で確認 | PA-ACL |
| 読むだけの役割で鍵を作れるか | 作れる。v5 の文書は4つの API の役割すべてに "Create and edit an API public key." と書く | 本文で確認 | CM-ACL |
| 招くのは誰か | Account Admin。"Have an Account Admin sign in to your Apple Ads account. Go to the User Management tab within Account Settings. Edit or invite a new user and assign them one of the following roles: API Account Manager, API Account Read Only, Limited Access API Read & Write, or API Read Only." | 本文で確認 | H-API |
| 招く流れ | Sign In > Advanced で管理者として入る → 右上の Users メニューでアカウントを選ぶ → Account Settings > User Management → Invite Users → 名・姓・Apple Account → User Access and Role で API の役割 → Send Invite。招かれた人にメールで安全なコードが届き、Apple の URL に入ってコードを入れると有効になる | 本文で確認 | PA-OA |
| 招かれた側のメール | 招いたメールアドレスと同じアドレスで入る必要がある（"they'll have to sign in with the same email address that the invite was sent to"） | 本文で確認 | H-INV |
| 役割を API でないものに変えたら | API のアクセスは取り消され、その利用者に結びつく API のアクセスも取り消される | 本文で確認 | H-API |
| 自分（Account Admin）を API ユーザーにできるか | 「既存の利用者を Edit して API の役割を付ける」と書くので、別の Apple Account を招かなくてもよいように読める。ただし Admin と API Account Read Only を1人に重ねられるかは書かれていない | 本文からの読み取り / 重ねられるかは本文を探したが記述なし | H-API |
| 第三者に渡す道 | Sign in with Apple で第三者のサービスに Read and Write・Read Only・Limited Access を渡す道もある（1つのアカウントに1社まで）。nu-tori には要らない | 本文で確認 | H-API |

- **勧める: Account Admin（開発者）が、別の Apple Account を API Account Read Only で招き、その人（その Apple Account）で公開鍵を上げる。** 書けるのは Admin と API Account Manager と Limited Access: API Read & Write で、読むだけの役割ならキャンペーンや予算を変える口を、役割の側でも断る見込みが高い（"Read-only access to all resources"）【本文からの読み取り】
- 1人で済ませたいなら Admin の Apple Account を API の役割に「Edit」する道があるが、Admin の権限を失うのか、重なるのかが文書から分からない。**別の Apple Account を招くほうが安全**【本文からの読み取り】

## 問い2: 認証

### 鍵と client secret

| 問い | 答え | 確かさ | 出典 |
|---|---|---|---|
| 秘密鍵 | `openssl ecparam -genkey -name prime256v1 -noout -out private-key.pem` | 本文で確認 | PA-OA |
| 公開鍵 | `openssl ec -in private-key.pem -pubout -out public-key.pem` で取り出し、BEGIN・END の行ごと写す | 本文で確認 | PA-OA |
| 上げる場所 | "From the Ads UI, choose Account Settings > API. Paste the key … into the Public Key field." Save すると `clientId`・`teamId`・`keyId` のブロックが出る。後から Account Settings > API > Edit で直せる | 本文で確認 | PA-OA |
| 値の形 | `clientId SEARCHADS.<uuid>`、`teamId SEARCHADS.<uuid>`、`keyId <uuid>`（例の値） | 本文で確認 | PA-OA |
| 秘密鍵が漏れたら | 鍵と client secret を作り直し、上げ直す（"you need to re-create a private key and client secret, and reupload it"） | 本文で確認 | PA-OA |
| client secret のヘッダー | `alg`: 必ず `ES256`。`kid`: keyId | 本文で確認 | PA-OA |
| client secret の中身 | `aud`: `https://appleid.apple.com`。`iss`: teamId。`sub`: clientId。`iat`: 作った時刻（UNIX 秒）。`exp`: "must be greater than the current date and time, and less than 180 days from the `iat` timestamp" | 本文で確認 | PA-OA |
| 例のコード | Python の `authlib` で `exp = iat + 86400*180` と書く。"less than 180 days" と食い違うので、作るなら 180 日より少し短くする | 本文で確認 / 食い違いは本文からの読み取り | PA-OA |
| Node だけで作れるか | 文書は "make sure the library you use supports elliptic curve methods" と言うだけ。App Store Connect の調査で、Node 22 の `node:crypto` の `crypto.sign("sha256", data, { key, dsaEncoding: "ieee-p1363" })` が ES256 の署名を作れることは確かめた | 本文で確認 / 前の調査で確かめた | PA-OA、`app-store-connect-agent-access.md` |

- client secret は最長 180 日の JWT なので、**スクリプトが毎回その場で作れば、180 日ごとの作り直しは要らない**（秘密鍵と3つの ID だけを秘密の値に置く）【本文からの読み取り】。App Store Connect のスクリプトと同じ作り方で足りる

### トークンと呼び方

| 問い | 答え | 確かさ | 出典 |
|---|---|---|---|
| トークンの口 | `POST https://appleid.apple.com/auth/oauth2/token`、`Content-Type: application/x-www-form-urlencoded`、`grant_type=client_credentials`・`client_id`・`client_secret`・`scope=searchadsorg`。Platform API の walkthrough は本文（`-d`）で送る。v5 の例はクエリ文字列で送る | 本文で確認 | PA-ACC, PA-OA, CM-OA |
| 応答 | `access_token`、`token_type: "Bearer"`、`expires_in: 3600`（"The token lifetime (TTL) of one hour"）、`scope: "searchadsorg"`。切れたら同じ手順で取り直す（リフレッシュトークンは無い） | 本文で確認 | PA-OA |
| でたらめの値で投げたら | HTTP 400、`{"error":"invalid_client"}` | 観察 | OBS |
| API の呼び方 | `Authorization: Bearer {access_token}` と `X-AP-Context: adAccountId={adAccountId}` | 本文で確認 | PA-CALL |
| ヘッダーが要らない口 | `GET /v1/me`、`GET /v1/acls`、`GET /v1/orgs/{id}`、`GET /v1/advertiser-resources`、`POST /v1/ad-accounts`。予算の注文（budget orders）は組織が単位で、扱いが違う | 本文で確認 | PA-ACC |
| `/v1/me` | `{"result":{"userId":…,"orgId":…}}` | 本文で確認 | PA-ACC |
| `/v1/acls` | `result.acls[]` に `adAccount`（`id`・`name`・`orgId`）と `roles`。"Save the `adAccount.id` … That value is your `adAccountId`." "Each access token binds to exactly one org." | 本文で確認 | PA-ACC, PA-GACL |
| 組織と広告アカウント | Org → Ad Accounts → Campaigns の3段。App Store の広告アカウントは `productFeatures` に `APPSTORE_APP_MANUAL` を持つ | 本文で確認 | PA-ACC |
| v5 の場合 | `https://api.searchads.apple.com/api/v5/…`、`X-AP-Context: orgId={orgId}`。`GET /api/v5/acls`（`orgId`・`roleNames`・`paymentModel` など）と `GET /api/v5/me`（`userId`・`parentOrgId`）はヘッダーなし | 本文で確認 | CM-CALL, CM-ACL |
| 鍵なしで投げたら | `GET https://api.ads.apple.com/v1/me`・`/v1/acls`、`GET https://api.searchads.apple.com/api/v5/me`・`/acls`、`POST /v1/reports/apps/campaigns/query` はどれも 401。本文は v5 の形の `{"data":null,"pagination":null,"error":{"errors":[{"messageCode":"UNAUTHORIZED","message":"No authentication header provided","field":""}]}}` で、Platform API の文書にある `error.code` の形ではなかった。`RateLimit-*` は付いていなかった | 観察 | OBS |

- スクリプトの流れは「秘密鍵で client secret を作る → トークンを得る → 初回だけ `GET /v1/acls` で adAccountId を確かめる（秘密の値でなく設定に置いてよい）→ `X-AP-Context` を付けて呼ぶ」【本文からの読み取り】。1時間のトークンは呼ぶたびに取り直してもよい（呼ぶ回数が少ないため）

## 問い3: レポート

### 口（Platform API）

| 口 | 中身 | 要る絞り込み |
|---|---|---|
| `POST /v1/reports/apps/campaigns/query` | キャンペーンごと | なし |
| `POST /v1/reports/apps/adgroups/query` | 広告グループごと | `campaignId` |
| `POST /v1/reports/apps/ads/query` | 広告ごと | `campaignId` |
| `POST /v1/reports/apps/keywords/query` | キーワードごと（行に `insights.bidRecommendation.suggestedBidAmount` が付きうる） | `campaignId` |
| `POST /v1/reports/apps/searchterms/query` | 検索語ごと（`searchTermText`、`searchTermSource`、どのキーワードに当たったか） | `campaignId` |

（本文で確認 PA-REP, PA-KW, PA-ST, PA-REQ。"Ad group, ad, keyword, and search term reports require a `campaignId` filter."）`business-brands` は Apple Maps の広告で、nu-tori には要らない。

- 要求の本文（`AppsReportingRequest`）: `timeRange`（`start`・`end` は両端を含む `YYYY-MM-DD`、`timeZone` は `ORTZ`（既定、組織の時刻帯）か `UTC`、`granularity`）、`filters`、`sorting`、`pagination`（`pageSize` 最大 5000、既定 100）、`fields`（省くと全部）、`groupBy`、`options.includeRows`（`GRAND_TOTAL`、`EMPTY_METRICS`）【本文で確認 PA-REP, PA-REQ】
- 応答: `result.rows[]` の各行に `metadata`（名前・状態・`groupBy` の値）、`totalMetrics`（期間の合計）、`granularMetrics`（`granularity` を付けたときだけ、期間ごと）。`summary.grandTotal` もある【本文で確認 PA-REP】
- `groupBy`: キャンペーンと広告グループは `deviceClass`・`ageRange`・`gender`・`countryCode`・`adminArea`・`locality`・`countryOrRegion`。キーワードと検索語は `deviceClass`・`countryOrRegion` だけ。広告は `countryOrRegion` だけ【本文で確認 PA-REP, PA-REQ】

### 指標の名前（`AppsMetrics`。キャンペーンの `AppsCampaignMetrics` は足すものなし）

| 問いの言葉 | Platform API の名前 | 意味（原文） |
|---|---|---|
| impressions | `impressions` | "Total ad impressions." |
| taps | `taps` | "Total ad taps." |
| TTR | `ttr` | "taps divided by impressions" |
| 費用 | `localSpend`（`{amount, currency}`） | "Total spend in the reporting period." |
| avgCPT | `cpt` | "Average cost per tap."（v5 は `avgCPT`） |
| CPM | `cpm` | "Average cost per thousand impressions."（v5 は `avgCPM`） |
| installs | `tapInstalls`・`viewInstalls`・`totalInstalls` | タップ由来・表示由来・合計 |
| 新規と再 | `tapNewDownloads`・`tapRedownloads`・`viewNewDownloads`・`viewRedownloads`・`totalNewDownloads`・`totalRedownloads` | |
| CPA | `tapInstallCPI`、`totalAvgCPI` | v5 の文書: "Prior to API 5, this was the `avgCPA` field." |
| conversion rate | `tapInstallRate`、`totalInstallRate` | "Prior to API 5, this was the `conversionRate` field."（どちらも installs ÷ taps） |
| 予約注文 | `tapPreOrdersPlaced`・`viewPreOrdersPlaced`・`totalPreOrdersPlaced` | |

（本文で確認 PA-MET, CM-SR）v5 の文書は、タップ由来のインストールを「タップから 30 日」、表示由来を「表示から 1 日」の帰属の窓で数えると書く【本文で確認 CM-SR】。Platform API の `AppsMetrics` には窓の記述が無い【本文を探したが記述なし PA-MET】。

### 粒度と遡れる期間

| 粒度 | Platform API | v5（参考） |
|---|---|---|
| `HOURLY` | 幅 7 日以内、`start` は直近 365 日以内。広告と検索語は不可 | 幅 7 日以内、`startTime` は 30 日以内 |
| `DAILY` | 幅 90 日以内 | 幅 90 日以内、`startTime` は 90 日以内 |
| `WEEKLY` | 幅 14 日以上 | 幅 14 日超 365 日以下、`startTime` は 24 か月以内 |
| `MONTHLY` | 幅 90 日以上 | 幅 3 か月超、`startTime` は 24 か月以内 |
| なし | 1日だけ欲しいときは省く（`totalMetrics` だけ返る） | `returnRowTotals` が要る |

（本文で確認 PA-REP, CM-RR）**Platform API で、`HOURLY` 以外にどこまで遡れるかの上限は書かれていない**【本文を探したが記述なし PA-REP, PA-REQ】。v5 の上限（日ごとは直近 90 日、週・月は 24 か月）が続くかは分からない。

### 検索語レポートの制限

- 時刻帯は `ORTZ` だけ（"`UTC` is excluded"）、`HOURLY` 不可、`EMPTY_METRICS` 不可、`groupBy` は `deviceClass`・`countryOrRegion` だけ【本文で確認 PA-ST】
- "Low-volume search terms may be suppressed or aggregated to protect user privacy."（しきい値の数は Platform API の文書に無い）【本文で確認 PA-ST】。v5 は "The limit for search term-level reports is 10 impressions." と書き、`granularity` を付けるなら `returnRowTotals`・`returnGrandTotals` を `false` にせよと書く【本文で確認 CM-REP, CM-RR】
- v5 では年齢・性別・地域の `groupBy` は 100 インプレッション未満を `other` にまとめる【本文で確認 CM-RR】

### インプレッションシェア

| 問い | Platform API | v5 |
|---|---|---|
| 口 | `POST /v1/insights/apps/impression-share/query`。同期で、ページ送りで返る | `POST /api/v5/custom-reports` で報告の ID を得て、`GET /api/v5/custom-reports/{id}` で `downloadUri` を読む（作るのが非同期） |
| 粒度 | `DAILY`（最大 30 日）か `WEEKLY_SUN_SAT`（最大 4 週、`start` は日曜） | `DAILY` か `WEEKLY`（`WEEKLY` は `dateRange` を使う） |
| 時刻帯 | UTC 固定 | — |
| 回数の制限 | `pageSize` 最大 10000、並べ替えは2つまで | 24 時間に 10 本、範囲は 30 日まで、2020-04-12 より後。`downloadUri` は 90 秒で切れ、報告は2日残る |
| 行の項目 | `day`/`week`、`appName`、`promotedObjectId`、`countryOrRegion`、`searchTerm`、`lowImpressionShare`、`highImpressionShare`、`rank`（1 が最高）、**`searchPopularity1to5`** | `adamId`、`appName`、`countryOrRegion`、`searchTerm`、`lowImpressionShare`、`highImpressionShare`、`rank`（`ONE`〜`FIVE`・`GREATER_THAN_FIVE`）、**`searchPopularity`**（1〜5） |
| 値の刻み | 1〜90% は1%刻みで low と high が同じ、91〜100% は `0.91`/`1` | 10% 刻み（11〜20% なら 0.11 と 0.2） |
| 少ない語 | 期間で 10 インプレッション未満の語は出ない | 日に 10 インプレッションを超える語だけ |
| `promotedObjectId` | 概要は「絞らないと 400」、絞り込みの表は "Optional" と書き、食い違う | 任意（`adamId` と国で絞れる） |

（本文で確認 PA-INS, PA-IS, CM-IS）

## 問い4: キーワードの人気度と推奨キーワード

| 問い | 答え | 確かさ | 出典 |
|---|---|---|---|
| 人気度（1〜5）を API で取れるか | **取れる（Platform API）。** `POST /v1/insights/apps/search-term-popularity/query`。"Retrieves search term popularity rankings by App Store country or region and genre." | 本文で確認 | PA-INS |
| 画面の値と同じか | `searchPopularity1to5`: "Popularity across all genres within country/region on a 1–5 scale. `5` = most popular. Matches the Search Popularity metric displayed in Campaign Management." | 本文で確認 | PA-POP |
| ほかの値 | `searchPopularity1to100`（国の中の全ジャンルで 1〜100）、`searchPopularityInGenre`（ジャンルの中で 1〜100）、`rankInGenre`。どれも `fields` で頼んだときだけ返る | 本文で確認 | PA-POP |
| 粒度・時刻帯 | `WEEKLY_SUN_SAT` か `MONTHLY`、UTC 固定、`pageSize` 最大 10000 | 本文で確認 | PA-INS |
| 絞り込み | `week`/`month`、`countryOrRegion`、`genre`（`HEALTH_FITNESS` など15種）、`searchTerm`（`EQUALS`・`IN`・`CONTAINS`・`STARTS_WITH`）、各人気度の値 | 本文で確認 | PA-POP |
| 載る語の条件 | "Only terms meeting eligibility criteria (≥ 500 searches and ≥ 10 impressions within the reporting period) are included." 国とジャンルの組ごとに上位 500 語まで。約 90 の国と地域（ロシアとベラルーシを除く） | 本文で確認 | PA-POP |
| 自分のキャンペーンが無くても引けるか | 絞り込みにアプリやキャンペーンが無く、国とジャンルで引く口なので、キャンペーンは要らないように読める。ただし `X-AP-Context`（広告アカウント）は要る | 本文からの読み取り / ヘッダーは本文で確認 | PA-POP |
| 日本語の語が出るか | 国の一覧と日本の扱いは書かれていない（「約 90」とだけ） | 本文を探したが記述なし | PA-POP |
| インプレッションシェアの行に人気度があるか | **ある。** Platform API は `searchPopularity1to5`、v5 は `searchPopularity`（1〜5） | 本文で確認 | PA-IS, CM-IS |
| 推奨キーワードを API で取れるか | **取れる（Platform API）。** `POST /v1/suggestions/keywords/query`。`promotedObjectId`（アプリの Adam ID）と `promotedObjectType: APPSTORE_APP` が要り、`countriesOrRegions`・`terms`（種の語）で絞れる。結果は `text` と `popularity`（"Relative popularity score (not an absolute volume)"）。概要は 0〜100 と書く | 本文で確認 | PA-SUG |
| 句と分類 | `POST /v1/suggestions/phrases/query`（実際に打たれる複数語の句。`SEARCH` で既知の句の人気を引ける）、`POST /v1/suggestions/categories/query` | 本文で確認 | PA-SUG |
| suggestions は書き込みを含むか | 含まない。"Suggestions are read-only discovery tools … they're stateless. There's no apply or dismiss step" | 本文で確認 | PA-SUG |
| v5 で人気度・推奨キーワードを取れるか | v5 の目次（Apps・Campaigns・Keywords・Reports・Impression Share Reports）に、検索人気度を単独で引く口と推奨キーワードの口は無い。人気度はインプレッションシェアのカスタムレポートの中だけ | 本文を探したが記述なし | CM0, CM-KW |

- **AGENTS.md と `docs/agents/marketing.md` の決まりに当たる**: キーワードの人気度とそれを根拠にした判断は公開のリポジトリに置かず gn-t-k/nu-tori-ops に置く、と決めてある。スクリプトの出力（検索語・人気度・インプレッションシェア）を Issue・PR・コミットに貼らないことを、スクリプトの使い方の文に書くのがよい【本文からの読み取り】

## 問い5: レート制限

| 問い | 答え | 確かさ | 出典 |
|---|---|---|---|
| 数 | 決まった数は書かれていない。例の `RateLimit-Limit: 100` は応答の例 | 本文を探したが記述なし | PA-RL |
| ヘッダー（Platform API） | `RateLimit-Limit`（窓の中の回数）、`RateLimit-Remaining`（残り）、`RateLimit-Reset`（窓が戻るまでの秒数。時刻ではない）。"Every response, successful or not" に付く。IETF の RateLimit の草案に基づく | 本文で確認 | PA-RL |
| 超えたとき | 429 `rate_limit_exceeded`、`Retry-After`（秒）が付く。`Retry-After` を `RateLimit-Reset` より優先 | 本文で確認 | PA-RL, PA-CALL |
| 待ち方 | 2秒から倍にし、最大 16 秒で止める。成功したら戻す。残りが少なければ先に `RateLimit-Reset` だけ待つ | 本文で確認 | PA-RL |
| v5 | 数もヘッダーも書かれず、2・4・8・16 秒で待ち直せとだけ書く | 本文で確認 | CM-CALL |
| 401 にヘッダーが付くか | 鍵なしの 401 には `RateLimit-*` が付いていなかった（"successful or not" と食い違う。認証の前で返すためと思われる） | 観察 | OBS |
| 1回の大きさ | レポートの `pageSize` 最大 5000、インサイトは 10000 | 本文で確認 | PA-REQ, PA-INS |

- 読むだけで1日に数回なら、429 のとき `Retry-After` だけ待って1回やり直し、だめなら止める、で足りる【本文からの読み取り】

## 問い6: 読むだけの役割で POST のレポートや一覧が通るか

| 問い | 答え | 確かさ | 出典 |
|---|---|---|---|
| 役割ごとの、口ごとの許可の表 | 無い。役割の表は「Read-only access to all resources」の一文だけで、どの口が通るかの一覧は無い | 本文を探したが記述なし | PA-ACL, PA-ACC |
| 読むだけの役割の目的 | "View reporting and data across the Apple Ads account with read only permission"（ヘルプ）、"View reporting across the account with read-only permission."（v5） | 本文で確認 | H-INV, CM-ACL |
| レポートと一覧の方法 | Platform API はレポートも一覧も POST の `/query`。v5 も "POST: Creates new resources, finds resources, and pulls reports." | 本文で確認 | PA-CALL, CM-FN |
| 足りない権限のとき | 403 `forbidden`（"The request requires higher privileges than the access token provides."）。レポートの口も 403 を返しうると書く | 本文で確認 | PA-CALL, PA-ST |
| 結論 | 読むだけの役割の唯一の目的が「レポートを見る」で、レポートが POST でしか取れない以上、**POST の `/query` と GET の取得は通ると読むのが自然**。`/apply`・`/dismiss`・作成・更新・削除は 403 になると推せる | 本文からの読み取り | 上の行 |
| 推奨の apply は書き込みか | 書き込み。`/v1/recommendations/daily-budgets/apply` は "Updates the campaign's daily budget."、`target-cpas/apply` は目標 CPA を変える | 本文で確認 | PA-REC |

- **確かめる手順（鍵ができたら1回だけ）**: 読むだけの鍵で `GET /v1/acls` の `roles` が `API Account Read Only` であること、`POST /v1/reports/apps/campaigns/query` が 200 であることを見る。書き込みが 403 になることは、お金に触れるので試さない【本文からの読み取り】

### スクリプトの決まりの書き方

「GET だけ」は Platform API では成り立たない（一覧もレポートも POST）。代わりに**送ってよい（メソッド, パス）を列挙した許可リスト**にし、リストに無いものは送る前に断る。

```
GET  /v1/me
GET  /v1/acls
GET  /v1/orgs/{id}
GET  /v1/ad-accounts/{id}
GET  /v1/campaigns/{id}                      （ほかの1件の GET も同じ形で足す）
POST /v1/campaigns/query                     （adgroups・keywords・negative-keywords・ads なども /query だけ）
POST /v1/reports/apps/{campaigns|adgroups|ads|keywords|searchterms}/query
POST /v1/insights/apps/{impression-share|search-term-popularity}/query
POST /v1/suggestions/{keywords|phrases|categories|target-cpas}/query
POST /v1/recommendations/{daily-budgets|target-cpas}/query
```

- 決まりの一文の案: 「`scripts/apple-ads` は Apple Ads を読むだけで呼ぶ。送るのは、上の許可リストに合う GET と、パスが `/query` で終わる POST だけで、`/apply`・`/dismiss`・`bulk-`・作成・更新・削除は送らない。POST の本文は検索の条件で、Apple Ads の側は何も変わらない」【本文からの読み取り PA-CALL, PA-REC】
- 「パスが `/query` で終わる POST」を一般の規則にするだけでも、今の文書の書き込みの口（`POST /v1/campaigns`、`/v1/keywords/bulk-create`、`…/apply`、`…/dismiss`、`POST /v1/ad-accounts`）はすべて外れる【本文で確認 PA-CALL, PA-REC, PA-ACC】。それでも、将来 `/query` で終わる書き込みが足されても通らないよう、前置き（`reports`・`insights`・`suggestions`・`recommendations/*` ほか）も列挙するほうが固い【本文からの読み取り】
- トークンの口（`appleid.apple.com` への POST）は API の許可リストと別に、スクリプトの中の1か所で送る。App Store Connect のスクリプトと同じく、許可したホスト以外へ鍵つきの要求を出さない
- 二重にする: 役割（API Account Read Only）で Apple の側が断り、許可リストで手元の側が断る

## 問い7: キャンペーンが無い・支払いが未設定のアカウント

| 問い | 答え | 確かさ | 出典 |
|---|---|---|---|
| アカウントの作り方 | Advanced のアカウントは、名前・国・通貨・時刻帯・法人名などを入れ、規約に同意し、Business Details（税）を入れ、"Set up your payment method." まで進む。時刻帯と通貨は後から変えられない | 本文で確認 | H-SETUP |
| 支払いが無いと | "Your Apple Ads campaign won't run until your account includes a valid payment method." 支払いはキャンペーンを作る途中の Billing ページで足せる | 本文で確認 | H-PAY |
| 支払いが無くてもキャンペーンを作れるか | v5: `paymentModel` は `PAYG`・`LOC`・空文字（"There is no set payment method."）。"If you don't select a payment model, you can still create campaigns. You must select a payment model before a campaign is eligible to run." | 本文で確認 | CM-ACL |
| Platform API で支払いが無いと | 組織と広告アカウントの `systemStatus` が `INACTIVE` になりうる。理由の列挙に `NO_PAYMENT_METHOD_ON_FILE`、`ORG_NO_PAYMENT_METHOD_ON_FILE`、`TAX_VERIFICATION_PENDING`、`TERM_NOT_ACCEPTED` などがある。"An inactive org prevents all campaigns under it from serving." | 本文で確認 | PA-ORG |
| 支払いが無くても API ユーザーと鍵を作れるか | 書かれていない。上の「キャンペーンは作れる」「組織が INACTIVE で存在しうる」から、User Management と API のタブは使えると推せるが、明言は無い | 本文を探したが記述なし / 推しは本文からの読み取り | H-API, H-INV, PA-ORG |
| 広告アカウントが無いと | "If `acls` comes back empty, your org has no ad accounts yet." 広告アカウントは `POST /v1/ad-accounts` で作る（書き込みなので、読むだけの鍵では作らない） | 本文で確認 | PA-ACC |
| v5 の組織は Platform API で広告アカウントになっているか | 移し方（既存の組織・キャンペーングループが Platform API でどの広告アカウントになるか）は書かれていない | 本文を探したが記述なし | PA-ACC, PA-CL |
| キャンペーンが無いときレポートは空か | 明言は無い。`options` を省くと "returns only rows with actual metric data and no summary row" なので、キャンペーンも指標も無ければ `rows` は空、と推せる | 本文からの読み取り | PA-REQ |
| キャンペーンが無くても引ける口 | 検索語の人気度（国とジャンルで引く）と、推奨キーワード（アプリの Adam ID で引く）はキャンペーンを要しないように読める。どちらも広告アカウントの `X-AP-Context` は要る | 本文からの読み取り | PA-POP, PA-SUG |

- まとめると、**広告を1円も出さずに「鍵を作って人気度と推奨キーワードを読む」ことができそうだが、文書だけでは言い切れない**。言い切れない所は2つ: (a) 支払いの無いアカウントで API ユーザーを招き鍵を上げられるか、(b) 広告アカウント（`adAccountId`）が支払いの前から在るか。どちらも、開発者が Apple Ads の画面を開けば一度で分かる【本文からの読み取り】

## nu-tori への当てはめ

- `scripts/apple-ads` は Platform API（`https://api.ads.apple.com/v1/`）に向け、v5 は使わない（2027-01-26 で止まる）
- 秘密の値は秘密鍵（PEM）と `clientId`・`teamId`・`keyId`。client secret はその場で作るので置かない。adAccountId は秘密ではないので設定に置ける。置き場の考え方（Mac のファイル、クラウドは base64 で1行の環境変数）は `app-store-connect-agent-access.md` の「場所ごとに、秘密の値の置き場とネット」と同じでよい【本文からの読み取り】
- クラウドで使うなら、ネットの許可に `appleid.apple.com` と `api.ads.apple.com` が要る【本文で確認 PA-OA, PA-CALL】
- Apple の Node のクライアント（`@apple/apple-ads-platform`）はトークンの扱いまでするが、依存（`axios` ほか）が増え、書き込みの口も全部持つ。許可リストで閉じるなら、`node:crypto` と `fetch` だけの自前のほうが App Store Connect のスクリプトと揃う【本文からの読み取り NPM, PA-LIB】
- 出力に検索語・人気度が入るので、公開のリポジトリ・Issue・PR に貼らない（`docs/agents/marketing.md`、ops に置く）

### 開発者が手でやること（Account Admin として）

1. Apple Ads（Advanced）に入り、Account Settings > User Management で、別の Apple Account を **API Account Read Only** で招く
2. 招いた Apple Account でメールのコードを入れて受ける
3. その Apple Account で入り、Account Settings > API に公開鍵を貼って Save し、`clientId`・`teamId`・`keyId` を控える（秘密鍵は手元で openssl で作る）
4. 支払いが未設定でも 1〜3 ができるか、`GET /v1/acls` に広告アカウントが出るかを確かめる（問い7の言い切れない所）

### 確かめていないこと

- 読むだけの役割で、レポートの POST が 200 になり、書き込みが 403 になるか（問い6）
- 支払いの無いアカウントで API ユーザーと鍵が作れるか、広告アカウントが在るか（問い7）
- Platform API のレポートで、`HOURLY` 以外にどこまで遡れるか
- 検索語の人気度の口に日本（`JP`）と日本語の語が載るか
- インプレッションシェアの口で `promotedObjectId` が必須か任意か（文書が食い違う）
- 実際のレート制限の数
- Apple の Node のクライアントのソース（GitHub が取得できず）

## 出典一覧

Apple Ads Platform API（developer.apple.com、DocC の JSON。2026-11-28）
- PA0 — Apple Ads Platform API: https://developer.apple.com/documentation/apple-ads-platform-api
- PA-CL — Apple Ads Platform API Changelog: https://developer.apple.com/documentation/apple-ads-platform-api/changelog-apple-ads-platform-api
- PA-OA — Implementing OAuth for the Apple Ads Platform API: https://developer.apple.com/documentation/apple-ads-platform-api/implementing-oauth-for-the-apple-ads-platform-api
- PA-CALL — Calling the Apple Ads Platform API: https://developer.apple.com/documentation/apple-ads-platform-api/calling-apple-ads-platform-api
- PA-RL — Applying Rate Limits: https://developer.apple.com/documentation/apple-ads-platform-api/rate-limits
- PA-LIB — Using Client Libraries: https://developer.apple.com/documentation/apple-ads-platform-api/client-libraries
- PA-ACC — Managing Ad Accounts and API Access: https://developer.apple.com/documentation/apple-ads-platform-api/access-overview 、Org & Me Endpoints: https://developer.apple.com/documentation/apple-ads-platform-api/org-me
- PA-ACL — User ACL: https://developer.apple.com/documentation/apple-ads-platform-api/useracl
- PA-GACL — Get User ACL: https://developer.apple.com/documentation/apple-ads-platform-api/get-user-acls
- PA-ORG — Org: https://developer.apple.com/documentation/apple-ads-platform-api/org 、OrgSystemStatusReason: https://developer.apple.com/documentation/apple-ads-platform-api/orgsystemstatusreason 、AdAccountSystemStatusReason: https://developer.apple.com/documentation/apple-ads-platform-api/adaccountsystemstatusreason
- PA-REP — Managing Reports: https://developer.apple.com/documentation/apple-ads-platform-api/reports 、App Store Reports Endpoints: https://developer.apple.com/documentation/apple-ads-platform-api/apps-reports-endpoints 、Apps Data Objects: https://developer.apple.com/documentation/apple-ads-platform-api/apps-reports-objects
- PA-KW — Keywords Report: https://developer.apple.com/documentation/apple-ads-platform-api/get-app-keyword-reports 、KeywordInsights: https://developer.apple.com/documentation/apple-ads-platform-api/keywordinsights 、ReportingKeyword: https://developer.apple.com/documentation/apple-ads-platform-api/reportingkeyword
- PA-ST — Search Terms Report: https://developer.apple.com/documentation/apple-ads-platform-api/get-app-search-term-reports 、ReportingSearchTerm: https://developer.apple.com/documentation/apple-ads-platform-api/reportingsearchterm
- PA-MET — AppsMetrics: https://developer.apple.com/documentation/apple-ads-platform-api/appsmetrics 、AppsCampaignMetrics: https://developer.apple.com/documentation/apple-ads-platform-api/appscampaignmetrics
- PA-REQ — AppsReportingRequest: https://developer.apple.com/documentation/apple-ads-platform-api/appsreportingrequest 、AppsOptions: https://developer.apple.com/documentation/apple-ads-platform-api/appsoptions 、RequestPagination: https://developer.apple.com/documentation/apple-ads-platform-api/requestpagination 、TimeRange: https://developer.apple.com/documentation/apple-ads-platform-api/timerange
- PA-INS — Insights Endpoints: https://developer.apple.com/documentation/apple-ads-platform-api/insights-endpoints
- PA-IS — Impression Share Query: https://developer.apple.com/documentation/apple-ads-platform-api/query-app-impression-share-data 、ImpressionShareRow: https://developer.apple.com/documentation/apple-ads-platform-api/impressionsharerow
- PA-POP — Search Term Popularity Query: https://developer.apple.com/documentation/apple-ads-platform-api/query-app-search-term-popularity-data 、SearchTermPopularityRow: https://developer.apple.com/documentation/apple-ads-platform-api/searchtermpopularityrow
- PA-SUG — Suggestions Endpoints: https://developer.apple.com/documentation/apple-ads-platform-api/suggestions-endpoints 、Query Keyword Suggestions: https://developer.apple.com/documentation/apple-ads-platform-api/query-keyword-suggestions 、KeywordSuggestion: https://developer.apple.com/documentation/apple-ads-platform-api/keywordsuggestion
- PA-REC — Recommendations Endpoints: https://developer.apple.com/documentation/apple-ads-platform-api/recommendations-endpoints

Apple Ads Campaign Management API 5（developer.apple.com、DocC の JSON。2026-11-28）
- CM0 — Apple Ads（目次）: https://developer.apple.com/documentation/apple_ads
- CM-CL — Apple Ads Campaign Management API 5（変更履歴）: https://developer.apple.com/documentation/apple_ads/apple-search-ads-campaign-management-api-5
- CM-OA — Implementing OAuth for the Apple Ads API: https://developer.apple.com/documentation/apple_ads/implementing-oauth-for-the-apple-search-ads-api
- CM-CALL — Calling the Apple Ads API: https://developer.apple.com/documentation/apple_ads/calling-the-apple-search-ads-api
- CM-FN — Using Apple Ads API Functionality: https://developer.apple.com/documentation/apple_ads/using-apple-search-ads-api-functionality
- CM-ACL — UserAcl: https://developer.apple.com/documentation/apple_ads/useracl 、Get User ACL: https://developer.apple.com/documentation/apple_ads/get-user-acl 、Get Me Details: https://developer.apple.com/documentation/apple_ads/get-me-details
- CM-REP — Reports: https://developer.apple.com/documentation/apple_ads/reports 、Get Campaign-Level Reports: https://developer.apple.com/documentation/apple_ads/get-campaign-level-reports 、Get Search Term-Level Reports: https://developer.apple.com/documentation/apple_ads/get-search-term-level-reports
- CM-RR — ReportingRequest: https://developer.apple.com/documentation/apple_ads/reportingrequest
- CM-SR — SpendRow: https://developer.apple.com/documentation/apple_ads/spendrow
- CM-IS — Impression Share Reports: https://developer.apple.com/documentation/apple_ads/impression-share-reports 、Impression Share Report: https://developer.apple.com/documentation/apple_ads/impression-share-report 、CustomReportRequest: https://developer.apple.com/documentation/apple_ads/customreportrequest 、CustomReportResponse: https://developer.apple.com/documentation/apple_ads/customreportresponse
- CM-KW — Targeting Keywords and Negative Keywords: https://developer.apple.com/documentation/apple_ads/targeting-keywords-and-negative-keywords
- （取得できず: `https://developer.apple.com/tutorials/data/documentation/apple_search_ads.json` は 404）

Apple Ads のヘルプ（ads.apple.com。2026-11-28）
- H-INV — Invite users to your account: https://ads.apple.com/app-store/help/get-started/0011-invite-users-to-your-account
- H-API — Use the Apple Ads Platform API: https://ads.apple.com/app-store/help/campaigns/0022-use-the-apple-ads-platform-api
- H-SETUP — Set up an account: https://ads.apple.com/app-store/help/get-started/0004-set-up-an-account
- H-PAY — Set your payment method: https://ads.apple.com/app-store/help/get-started/0030-set-your-payment-method
- （ページの一覧: https://ads.apple.com/app-store/sitemap.xml ）

npm（2026-11-28）
- NPM — `@apple/apple-ads-platform` のメタデータ: https://registry.npmjs.org/@apple%2Fapple-ads-platform （GitHub の https://github.com/apple/apple-ads-platform-api-node は、このセッションの proxy が通さず取得できず）

観察（2026-11-28、秘密は使っていない）
- OBS — 鍵なしの `curl`: `GET https://api.ads.apple.com/v1/me`・`/v1/acls`、`GET https://api.searchads.apple.com/api/v5/me`・`/acls`、`POST https://api.ads.apple.com/v1/reports/apps/campaigns/query` が 401。でたらめの `client_id`・`client_secret` で `POST https://appleid.apple.com/auth/oauth2/token` が 400 `invalid_client`
