# エージェントが App Store Connect API で掲載情報（文言とスクリーンショット）を書く

調査日: 2026-11-28
対象: 掲載情報の正本（`site/src/app-store-connect-listing.ts` と `site/src/app-store-screenshot-images/`）を、エージェントが App Store Connect API で App Store Connect に写すために、(1) 文言を書く口、(2) どの版の状態で何を変えられるか、(3) スクリーンショットを上げる手順、(4) それぞれに要る役割と、その役割で他に何ができてしまうか、(5) 版を作る口、(6) 回数の上限と送り先のホスト。審査に出す・公開するは作らない前提。前の調査は `docs/research/app-store-connect-agent-access.md`（キーの種類、JWT の作り方と `scope`、秘密の値の置き場。ここでは繰り返さない）と `docs/research/app-store-screenshots.md`（スクリーンショットの中身と大きさ）。今の手作業の手順は `scripts/app-store-connect-listing-wizard`

> **確認の方法と限界**
> - Apple の App Store Connect API の OpenAPI の仕様（`https://developer.apple.com/sample-code/app-store-connect/app-store-connect-openapi-specification.zip`、`info.version` **4.6.1**、zip の `Last-Modified` 2026-11-19）を落とし、パス・メソッド・スキーマ・列挙の値を `jq` で読んだ。これを「仕様で確認」と書く。前の調査は 4.5（2026-09-23）で、その後の 4.5.1 で**スクリーンショットの口が入れ替わった**（下の問い3）。
> - Apple の文書は DocC の JSON（`https://developer.apple.com/tutorials/data/documentation/appstoreconnectapi/<パス>.json`）で本文を読んだ。App Store Connect ヘルプ（`developer.apple.com/help/app-store-connect/…`）と役割の表（`https://developer.apple.com/support/roles/` は `https://developer.apple.com/help/account/access/roles/` へ転送される）は HTML を読み、表の印（`icon-checksolid` など）と凡例を突き合わせた。いずれも 2026-11-28。
> - 本文で確かめた主張は「本文で確認」と書き、短い英語の原文を添える。仕様で確かめたものは「仕様で確認」（次の版で変わりうるので、文書の約束より弱い）。本文から推し量ったものは「本文からの読み取り」、探しても記述が無かったものは「本文を探したが記述なし」と書く。
> - **App Store Connect のアカウントでは何も動かしていない**（鍵が無い。API はどの口も呼んでいない）。どの役割で何が通るかは、文書と役割の表からの読み取りで、試していない。第三者の道具（fastlane deliver など）のソースは見ていない。二次情報（ブログ、記事、SNS）は使っていない。

## 結論の要約

- **文言は2つの口の PATCH で書ける**: 説明文・キーワード・プロモーション用テキスト・What's New・サポート URL・マーケティング URL は `PATCH /v1/appStoreVersionLocalizations/{id}`、名前・サブタイトル・プライバシーポリシーの URL は `PATCH /v1/appInfoLocalizations/{id}`。言語の行を足すのは同じパスの POST（`locale` は `ja` など）。字数の上限は仕様に無く（`maxLength` は仕様全体で0件）、ヘルプに書かれている: 名前 2〜30字、サブタイトル 30字、プロモーション用テキスト 170字、説明文 4000字、キーワード 100 バイト（別のページは 100 字）、What's New 4000字（本文と仕様で確認）
- **プロモーション用テキストだけは公開中の版でも変えられる**: "You can update the Promotional Text for your version at any time. Update other attributes when your app is in an editable state."（API の文書）。ほかの欄は、版が Prepare for Submission・Rejected・Metadata Rejected・Developer Rejected などの「編集できる」状態のときだけ。名前とサブタイトルは appInfo の側にあり、新しい版を作って編集できる状態のあいだに変える（本文で確認）
- **スクリーンショットの口は 4.5.1 で非推奨になった**: `appScreenshotSets`・`appScreenshots`（予約 → PUT → `uploaded` と MD5 の `sourceFileChecksum` で確定）は "deprecated" で、代わりは **App Asset Library**（`appAssetLibraryImages` を予約 → PUT → `uploaded: true` だけで確定 → `appAssetLibraryPlacements` で版の言語に置く → `appAssetLibraryPlacementOrderingRequests` で並べる）。端末の大きさは列挙ではなく、参照データ（`appAssetLibraryRefData`）から実行時に読む（本文で確認）。古い口は仕様から消えておらず、いつ止まるかは書かれていない
- **役割**: 今の Developer の鍵では書けない。役割の表の「Edit App Store details」は Account Holder・Admin・App Manager・**Marketing**・Customer Support で、Developer に無い（本文で確認）。**文言だけなら Marketing が、文書どうしが一致する中で最も狭い**。Marketing は「Submit apps」が無く、"Users with the marketing role can’t add app versions to a submission."（本文で確認）。ただし **App Asset Library の API は "ACCOUNT_HOLDER・ADMIN・APP_MANAGER" と書かれ、Marketing が入っていない**（ヘルプの画面の側は Marketing を含む。食い違い）。文書どおりなら、API でスクリーンショットを上げるには App Manager が要り、App Manager は審査に出す・公開する・価格を変えることもできる
- **JWT の `scope` で書き込みを絞れるとは書かれていない**: 文書の `scope` の説明は今も "The HTTP `GET` method" だけで、POST・PATCH の書き方も、照合の細部も増えていない（本文を探したが記述なし）。鍵を持つ者は自分で別の JWT を作れるので、`scope` は漏れたトークンの被害を減らすだけ（本文からの読み取り）。書き込みの口を絞るのは、今の読む道具と同じくスクリプトの側でやる
- **版を作る**のは `POST /v1/appStoreVersions`（`versionString`・`platform`・app の関係が要る）。役割の表の「Create app versions」は Account Holder・Admin・App Manager・Marketing（本文で確認）
- **回数の上限**は前の調査と同じ（キーごとに1時間の上限、例は 3500、`X-Rate-Limit`、超えると 429）。**アップロードの送り先**は応答の `uploadOperations[].url` で決まり、文書の例はどれも `https://store-030.blobstore.apple.com/…`。決まったホストの一覧は無いので、ネットを絞る場所では、許可する名前を前もって決めきれない（本文で確認と、本文からの読み取り）

## 前提: 2026-11-28 時点の版

| 問い | 答え | 確かさ | 出典 |
|---|---|---|---|
| App Store Connect API の仕様 | `info.version` 4.6.1。zip の `Last-Modified` は 2026-11-19 | 仕様で確認 | 上の zip の `openapi.oas.json` |
| 前の調査からの変化 | 4.5.1 で App Asset Library が入り、"The App Screenshot Sets, App Screenshots, App Preview Sets, and App Previews resources are deprecated." 4.6・4.6.1 は掲載情報の文言の口に変更なし（4.6.1 は複数席のサブスクリプション、年齢制限の申告の追加など） | 本文で確認 | App Store Connect API 4.5.1 / 4.6 / 4.6.1 release notes |
| 非推奨の口が仕様に残っているか | 残っている。`/v1/appScreenshotSets`（POST）、`/v1/appScreenshotSets/{id}`（GET・DELETE）、`/v1/appScreenshots`（POST）、`/v1/appScreenshots/{id}`（GET・PATCH・DELETE）、`/v1/appScreenshotSets/{id}/relationships/appScreenshots`（GET・PATCH）。仕様の上では `deprecated: true` の印も付いていない | 仕様で確認 | 同上 |
| 非推奨の口がいつ止まるか | 書かれていない | 本文を探したが記述なし | 4.5.1 release notes、App Screenshot Sets、Migrating to the App Asset Library |

## 問い1: 文言を書く口

### 口と要求の形

| 問い | 答え | 確かさ | 出典 |
|---|---|---|---|
| 版の言語ごとの文言の口 | `POST /v1/appStoreVersionLocalizations`（新しい言語を足す）、`PATCH /v1/appStoreVersionLocalizations/{id}`（直す）、`DELETE …/{id}`、`GET …/{id}`。一覧は `GET /v1/appStoreVersions/{id}/appStoreVersionLocalizations` | 仕様で確認 | `openapi.oas.json`、https://developer.apple.com/documentation/appstoreconnectapi/app-store-version-localizations |
| PATCH の形 | `{"data": {"type": "appStoreVersionLocalizations", "id": "<id>", "attributes": {...}}}`。属性は `description`・`keywords`・`marketingUrl`（uri）・`promotionalText`・`supportUrl`（uri）・`whatsNew`。どれも任意で null を許す。`locale` は変えられない | 仕様で確認 | `AppStoreVersionLocalizationUpdateRequest` |
| POST の形 | 同じ属性に `locale`（必須）を足し、`relationships.appStoreVersion`（必須）で版を指す。任意で `placements`（App Asset Library の置き場） | 仕様で確認 | `AppStoreVersionLocalizationCreateRequest` |
| アプリ全体の言語ごとの文言の口 | `POST /v1/appInfoLocalizations`、`PATCH /v1/appInfoLocalizations/{id}`、`DELETE …/{id}`、`GET …/{id}`。一覧は `GET /v1/appInfos/{id}/appInfoLocalizations` | 仕様で確認 | `openapi.oas.json`、https://developer.apple.com/documentation/appstoreconnectapi/app-info-localizations |
| その属性 | `name`・`subtitle`・`privacyPolicyUrl`・`privacyChoicesUrl`・`privacyPolicyText`（tvOS 用）。POST は `name` と `locale` が必須で、`relationships.appInfo` で appInfo を指す | 仕様で確認、tvOS 用は本文で確認 | `AppInfoLocalizationCreateRequest`／`UpdateRequest`、App Info Localizations |
| 2つの言語の組をそろえる | "If the App Store version and the app info don’t have the same set of localizations, you will receive an erorr when you submit the version to the App Store." 言語を足すときは両方に足す | 本文で確認 | https://developer.apple.com/documentation/appstoreconnectapi/post-v1-appstoreversionlocalizations 、…/post-v1-appinfolocalizations |
| 作れる言語 | ヘルプに 50 の言語・地域が並ぶ。API の `locale` の短い名前は別のページにあり、日本語は `ja` | 本文で確認 | https://developer.apple.com/help/app-store-connect/reference/app-information/app-store-localizations 、https://developer.apple.com/documentation/appstoreconnectapi/managing-metadata-in-your-app-by-using-locale-shortcodes |
| 言語を足せるとき | "You can manage languages only when the app status is editable." | 本文で確認 | https://developer.apple.com/help/app-store-connect/manage-app-information/localize-app-information |
| 応答の誤り | POST・PATCH とも 400・401・403（"Request not authorized."）・404（PATCH）・409（"The provided resource data is not valid."）・422・429 | 本文で確認 | 上の各エンドポイントのページ |
| 審査へのメモ（wizard の7段目） | `PATCH /v1/appStoreReviewDetails/{id}` の `notes`（ほかに連絡先、デモアカウント）。版から `GET /v1/appStoreVersions/{id}/appStoreReviewDetail` でたどる。"It isn’t visible to customers and can be edited at any time." | 仕様で確認、編集できるときは本文で確認 | `AppStoreReviewDetailUpdateRequest`、https://developer.apple.com/help/app-store-connect/reference/app-information/platform-version-information |

### 属性ごとの制約

仕様には字数の制約が1つも無い（`maxLength` は仕様全体で0件。仕様で確認）。サーバーが受け付けるかは、下のヘルプの上限で決まると読める（本文からの読み取り）。

| 欄（画面の名前） | API の属性 | 上限・決まり | 確かさ | 出典 |
|---|---|---|---|---|
| Name | `appInfoLocalizations.name` | "at least two characters and no more than 30 characters" | 本文で確認 | https://developer.apple.com/help/app-store-connect/reference/app-information/app-and-compliance-information |
| Subtitle | `appInfoLocalizations.subtitle` | "can’t be longer than 30 characters" | 本文で確認 | 同上 |
| Privacy Policy URL | `appInfoLocalizations.privacyPolicyUrl` | iOS では必須 | 本文で確認 | 同上 |
| Promotional Text | `appStoreVersionLocalizations.promotionalText` | "can’t be longer than 170 characters" | 本文で確認 | https://developer.apple.com/help/app-store-connect/reference/app-information/platform-version-information |
| Description | `…description` | "Limited to 4000 characters." プレーンテキストで、HTML は効かない | 本文で確認 | 同上 |
| Keywords | `…keywords` | ヘルプは "up to 100 bytes"、1語は2字より長く。Product Page の案内は "limited to 100 characters total" で、**食い違う**（`site/src/listing-rule-violations.ts` は狭いバイトで数えている） | 本文で確認（両方） | 同上、https://developer.apple.com/app-store/product-page/ |
| Support URL・Marketing URL | `…supportUrl`・`…marketingUrl` | プロトコルを含む URL 全体。仕様の `format` は `uri`。サポート URL は必須 | 本文と仕様で確認 | platform-version-information |
| What’s New in this Version | `…whatsNew` | "Limited to 4000 characters." 最初の版には無く、2つめの版から必須 | 本文で確認 | 同上 |
| App Review の Notes | `appStoreReviewDetails.notes` | "up to 4000 bytes" | 本文で確認 | 同上 |

### 編集中の版と appInfo の探し方

| 問い | 答え | 確かさ | 出典 |
|---|---|---|---|
| 版の一覧と絞り方 | `GET /v1/apps/{id}/appStoreVersions?filter[platform]=IOS&filter[appVersionState]=…`。ほかに `filter[versionString]`、`filter[appStoreState]`、`include=appStoreVersionLocalizations` など | 仕様で確認 | `openapi.oas.json` |
| 版の状態の欄 | `appVersionState`（新しい方）と `appStoreState`（`deprecated: true`）。`appVersionState` の値は `ACCEPTED`・`DEVELOPER_REJECTED`・`IN_REVIEW`・`INVALID_BINARY`・`METADATA_REJECTED`・`PENDING_APPLE_RELEASE`・`PENDING_DEVELOPER_RELEASE`・`PREPARE_FOR_SUBMISSION`・`PROCESSING_FOR_DISTRIBUTION`・`READY_FOR_DISTRIBUTION`・`READY_FOR_REVIEW`・`REJECTED`・`REPLACED_WITH_NEW_VERSION`・`WAITING_FOR_EXPORT_COMPLIANCE`・`WAITING_FOR_REVIEW`。`READY_FOR_SALE` は古い `appStoreState` の側にだけある | 仕様で確認 | `AppStoreVersion`、`AppVersionState`、`AppStoreVersionState` |
| `READY_FOR_SALE` と `READY_FOR_DISTRIBUTION` | 公開中の版は、新しい欄では `READY_FOR_DISTRIBUTION`（ヘルプの「Ready for Distribution」）にあたる | 本文からの読み取り（列挙の名前とヘルプの状態名から） | 同上、app-and-submission-statuses |
| appInfo の探し方 | `GET /v1/apps/{id}/appInfos`。フィルターは無い（`fields`・`include`・`limit` だけ）。各行の `state` で見分ける。値は `ACCEPTED`・`DEVELOPER_REJECTED`・`IN_REVIEW`・`PENDING_RELEASE`・`PREPARE_FOR_SUBMISSION`・`READY_FOR_DISTRIBUTION`・`READY_FOR_REVIEW`・`REJECTED`・`REPLACED_WITH_NEW_INFO`・`WAITING_FOR_REVIEW`。`appStoreState` は非推奨 | 仕様で確認 | `AppInfo` |
| appInfo の状態の意味 | "You can also find your app’s status, which tells you if the app metadata is editable." | 本文で確認 | https://developer.apple.com/documentation/appstoreconnectapi/app-infos |
| appInfo が何行返るか | 公開中のものと、次の版の分（新しい版を作ると `PREPARE_FOR_SUBMISSION` の行が増える）の2つになると読めるが、行の数の記述は無い | 本文を探したが記述なし | app-infos、app-info-localizations |

## 問い2: 編集できる版の状態

### 状態ごと

ヘルプの状態の表の「Editable」の印（"If an app status indicates as editable below, you can edit app metadata when the app has this status."）と、スクリーンショットを上げられる状態の一覧（"submit them for review when your app has one of these statuses: Prepare for Submission, Invalid Binary, Rejected, Metadata Rejected, Developer Rejected"）を突き合わせた（本文で確認、https://developer.apple.com/help/app-store-connect/reference/app-information/app-and-submission-statuses 、https://developer.apple.com/help/app-store-connect/manage-app-information/manage-your-app-store-assets ）。

| 版の状態（`appVersionState`） | 文言（プロモーション用テキスト以外） | スクリーンショット | 注 |
|---|---|---|---|
| `PREPARE_FOR_SUBMISSION` | 変えられる | 変えられる | |
| `READY_FOR_REVIEW` | 変えられる | **変えられない** | "Images and videos aren't editable in this state." |
| `INVALID_BINARY` | 変えられる | 変えられる | |
| `WAITING_FOR_REVIEW` | 一部だけ | **変えられない** | "Edit certain app information." "you can't upload or edit screenshots or app previews." どの欄が「certain」かは書かれていない |
| `IN_REVIEW` | 変えられない | 変えられない | 審査から外すことはできる |
| `ACCEPTED` | 変えられる（同じ提出の中で落とされた項目を直すため） | 一覧に無い | |
| `WAITING_FOR_EXPORT_COMPLIANCE` | 変えられる | 一覧に無い | |
| `PENDING_DEVELOPER_RELEASE`・`PROCESSING_FOR_DISTRIBUTION`・`PENDING_APPLE_RELEASE` | 変えられない | 変えられない | |
| `READY_FOR_DISTRIBUTION`（公開中） | 変えられない | 変えられない | プロモーション用テキストだけ変えられる（下） |
| `REJECTED`・`METADATA_REJECTED`・`DEVELOPER_REJECTED` | 変えられる | 変えられる | |

- `ACCEPTED` と `WAITING_FOR_EXPORT_COMPLIANCE` でスクリーンショットを変えられるかは、上げられる状態の一覧に無いので、変えられないと読む（本文からの読み取り）
- 編集できない状態で PATCH を送ったときの誤りの形は、文言の口では書かれていない。App Asset Library の置き場の例では 409 `STATE_ERROR.INVALID_STATE`（本文で確認、Placing assets on your App Store surfaces）

### プロモーション用テキストが公開中の版でも変えられることの裏付け

| 出典 | 原文 | 確かさ |
|---|---|---|
| API の文書（App Store Version Localizations） | "You can update the Promotional Text for your version at any time. Update other attributes when your app is in an editable state." | 本文で確認 |
| ヘルプ（Platform version information） | "Promotional text lets you inform your App Store visitors of any current app features without requiring an updated submission." | 本文で確認 |
| Product Page の案内 | "You can update promotional text at any time without having to submit a new version of your app." | 本文で確認 |
| ヘルプの「Required, localizable, and editable properties」 | 版の表に Promotional Text・Description・Keywords・Screenshots の行が今は無く、「いつでも変えられる（Editable）」の印から読むことはできない | 本文を探したが記述なし |

よって、公開中の版（`appVersionState` が `READY_FOR_DISTRIBUTION`）の `appStoreVersionLocalizations` に、`promotionalText` だけを入れた PATCH を送ればよい、と読める（本文からの読み取り）。ほかの属性を同じ PATCH に混ぜたときに、全体が断られるのか、その属性だけ無視されるのかは書かれていない（本文を探したが記述なし）。スクリプトは、公開中の版には `promotionalText` だけを送るのが安全（本文からの読み取り）。

### 名前とサブタイトル（appInfo の側）

| 問い | 答え | 確かさ | 出典 |
|---|---|---|---|
| 名前を変えられるとき | "You can edit it until you submit the app to App Review. Later, you can change the name when you create a new version or the status of the app version permits editing this property." | 本文で確認 | app-and-compliance-information |
| サブタイトル | "You can update your subtitle when submitting a new version of your app" | 本文で確認 | https://developer.apple.com/app-store/product-page/ |
| いつでも変えられるか | 「Required, localizable, and editable properties」の App information の表で、Name と Subtitle に Editable の印は無い（License Agreement、Primary Language などには有る）。Privacy Policy URL・Privacy Choices URL にも無い | 本文で確認 | https://developer.apple.com/help/app-store-connect/reference/app-information/required-localizable-and-editable-properties |
| API で書くときの相手 | 新しい版を作ったあとの、`state` が `PREPARE_FOR_SUBMISSION`（などの編集できる状態）の appInfo の `appInfoLocalizations` を PATCH する | 本文からの読み取り（app-infos の "tells you if the app metadata is editable" と上の表から） | — |

## 問い3: スクリーンショットを上げる手順

### 新しい口: App Asset Library（4.5.1 から）

App Store Connect の画面の側も、スクリーンショットとプレビューは「Asset Library」に置かれる形になっている（"Your app previews, screenshots and creative assets … all live in Asset Library"。本文で確認、manage-your-app-store-assets）。

| 段 | 要求 | 中身 | 確かさ | 出典 |
|---|---|---|---|---|
| 0. ライブラリを知る | `GET /v1/apps/{id}/assetLibrary` | アプリに1つ。"The library ID is stable for the life of the app." | 本文で確認 | Understanding the App Asset Library、Migrating to the App Asset Library |
| 0. 仕様を読む | `GET /v1/appAssetLibraryRefData`（`fields[appAssetLibraryRefData]=features,placementProfileGroups,imageSpecs,placementTypes,displayClasses` などで絞れる） | 置き場の種類、端末の群（placement group）と表示の型（display class）の対応、画像の仕様（縦横の画素、拡張子、`maxFileSize`、`alphaAllowed`）、群ごとの枚数の上限 | 本文と仕様で確認 | Discovering asset specifications |
| 1. 予約 | `POST /v1/appAssetLibraryImages` | `fileName`・`fileSize`（1 以上）・`category`（スクリーンショットは `APP_SCREENSHOTS_AND_PREVIEWS`）が必須、任意で `referenceName`。`relationships.assetLibrary` でライブラリを指す。応答は `state: AWAITING_UPLOAD` と `uploadOperations` | 本文と仕様で確認 | Uploading and managing image assets、`AppAssetLibraryImageCreateRequest` |
| 2. 送る | 各 `uploadOperations` の `method`（例は `PUT`）・`url`・`requestHeaders`（例は `Content-Type: image/png`）で、ファイルの `offset` から `length` バイトを本文にする | 大きいファイルは複数に分かれ、"upload the parts concurrently and in any order"。"The upload URLs are unauthenticated and time-limited, so you don’t send a JSON Web Token (JWT), and you don’t share them." | 本文で確認 | 同上 |
| 3. 確定 | `PATCH /v1/appAssetLibraryImages/{id}` に `{"uploaded": true}` | "Asset library commits take `uploaded` alone. … there’s no `sourceFileChecksum` attribute to send." 受け取ったバイト数が予約の `fileSize` と違えば失敗 | 本文で確認 | 同上 |
| 4. 処理を待つ | `GET /v1/appAssetLibraryImages/{id}` の `state` | `UPLOAD_COMPLETE`（処理中）→ `PREPARE_FOR_SUBMISSION`（置ける）か `FAILED`（`stateDetails` に理由。消して予約からやり直す）。成功すると `specId`（合った仕様）と `imageAsset`（`templateUrl`・幅・高さ）が入る。`specId` が狙った仕様かを参照データで確かめる | 本文で確認 | 同上 |
| 5. 置く | `POST /v1/appAssetLibraryPlacements` | `placementType: APP_SCREENSHOT`、`placementGroup`（例 `IPHONE_DYNAMIC_ISLAND_LARGE_PROFILE`。参照データから読む）、`relationships.image` と `relationships.appStoreVersionLocalization`。置き場は作ったあと変えられない | 本文で確認 | Placing assets on your App Store surfaces |
| 6. 並べる | `POST /v1/appAssetLibraryPlacementOrderingRequests` | `placementGroup` と、`orderedPlacements` に並べたい順の置き場の ID、`relationships.appStoreVersionLocalization`。群ごと・言語ごとに1回 | 本文で確認 | 同上 |
| 確かめる | `GET /v1/appStoreVersionLocalizations/{id}/placements?filter[placementType]=APP_SCREENSHOT&filter[placementGroup]=…&sort=placementGroupPosition&include=image` | 並びは応答の順で分かる（`placementGroupPosition` は並べ替えの鍵だけで、属性としては読めない） | 本文で確認 | 同上 |
| 差し替える | 置き場を DELETE → 新しい画像で置き場を作る → 並べ直す | "You can’t change a placement after you create it." 画像の中身も確定後は変えられない（"The image binary is immutable after commit"） | 本文で確認 | 同上、Uploading and managing image assets |
| 消す | `DELETE /v1/appAssetLibraryPlacements/{id}`（画像はライブラリに残る）→ 要らなければ `DELETE /v1/appAssetLibraryImages/{id}` | 置き場の残る画像を消すと 409 `STATE_ERROR.ASSET_HAS_PLACEMENTS`。消す順は置き場が先。画面の側では、画像を消せるのは Prepare for Submission のときだけ | 本文で確認 | 同上、manage-your-app-store-assets |
| 枚数の上限 | App Store の版では、群ごとにスクリーンショット 10 枚・プレビュー 3 本・header 1 つ。参照データの `features[].placementPolicies[].groupLimits[].maxCount` で読む | 本文で確認 | Discovering asset specifications |
| 審査 | 置き場は親（版）と一緒に審査を通る。置き場の `state` は親の状態を映す（`ASSET_PROCESSING`・`PARENT_PREPARE_FOR_SUBMISSION` … `PARENT_APPROVED`）。公開済みの版には置き場を作れない（409） | 本文と仕様で確認 | 同上、`AppAssetLibraryPlacementState` |

- **端末の大きさは列挙ではなく実行時に読む**: "Placement group identifiers that you read from the reference data replace the old display-type enumeration values." "Apple adds new device families to the reference data without an API version change"（本文で確認、Migrating to the App Asset Library）。表示の型の列挙（`AppAssetLibraryDisplayClass`）には `IPHONE_DYNAMIC_ISLAND_LARGE_DISPLAY`・`IPHONE_DYNAMIC_ISLAND_MEDIUM_DISPLAY`・`IPHONE_DUO` などがある（仕様で確認）。nu-tori の 1206×2622（iPhone with Dynamic Island (medium display)）に合う群の名前は、文書の例に出てこない。参照データの `placementProfileGroups` で `displayClassId` が `IPHONE_DYNAMIC_ISLAND_MEDIUM_DISPLAY` のものを探す（本文からの読み取り）
- **差分だけ送るのに使える属性**: 画像の GET で返るのは `fileName`・`fileSize`・`referenceName`・`specId`・`state`・`imageAsset`・日時で、**チェックサムは無い**（仕様で確認、`AppAssetLibraryImageCommonAttributes`）。`referenceName` は任意の文字列で、`filter[referenceName]` で引け、PATCH で直せる（本文と仕様で確認）。Apple は重複の判定に「同じファイルは1回上げ、置き場を言語ごとに作る」ことを勧め、"You no longer need to hash each file" と書く（本文で確認）。nu-tori が自分で中身のハッシュを `referenceName` に入れて、上げ直しが要るかを見分けることはできる（本文からの読み取り）
- 予約は1週間ほどで切れる。"plan to finish an upload within a week of creating the asset reservation." 正確な期限は URL の `Expires`（本文で確認、Uploading Assets to App Store Connect）。`filter[state]=AWAITING_UPLOAD` で放置された予約を探して消せる（本文で確認）

### 古い口: `appScreenshotSets`・`appScreenshots`（非推奨）

| 段 | 要求 | 中身 | 確かさ | 出典 |
|---|---|---|---|---|
| 組を探す・作る | `GET /v1/appStoreVersionLocalizations/{id}/appScreenshotSets?filter[screenshotDisplayType]=…`、無ければ `POST /v1/appScreenshotSets`（`screenshotDisplayType`、`relationships.appStoreVersionLocalization`） | 言語と表示の型ごとの入れ物 | 仕様で確認 | App Screenshot Sets |
| 予約 | `POST /v1/appScreenshots`（`fileName`・`fileSize`、`relationships.appScreenshotSet`） | 応答は `uploadOperations` と `assetDeliveryState.state: AWAITING_UPLOAD` | 本文と仕様で確認 | Uploading Assets to App Store Connect |
| 送る | 新しい口と同じ（PUT、`requestHeaders`、分割、JWT なし） | | 本文で確認 | 同上 |
| 確定 | `PATCH /v1/appScreenshots/{id}` に `uploaded: true` と `sourceFileChecksum`（"the MD5 checksum of your original, entire asset file"） | 失敗すると、受け取ったバイト数かチェックサムが合わない | 本文で確認 | 同上 |
| 確かめる | `GET /v1/appScreenshots/{id}` の `assetDeliveryState.state`: `UPLOAD_COMPLETE` → `COMPLETE`（成功）か `FAILED`（`errors` を読み、消して予約からやり直す） | | 本文と仕様で確認 | 同上、`AppMediaAssetState` |
| 並べ替え | `PATCH /v1/appScreenshotSets/{id}/relationships/appScreenshots` に `[{type: "appScreenshots", id}, …]` の配列 | | 仕様で確認 | `AppScreenshotSetAppScreenshotsLinkagesRequest` |
| 消す | `DELETE /v1/appScreenshots/{id}`、組ごとなら `DELETE /v1/appScreenshotSets/{id}`（中のスクリーンショットも消える） | 組を消すと中身も消えることは、移行の文書の "set-based deletes … where removing a screenshot set removed its screenshots" による | 仕様で確認、連鎖は本文で確認 | Migrating to the App Asset Library |
| 差分に使える属性 | GET で `fileName`・`fileSize`・`sourceFileChecksum`・`imageAsset`・`assetDeliveryState` が返る | | 仕様で確認 | `AppScreenshot` |
| 表示の型の値 | `APP_IPHONE_67`・`APP_IPHONE_65`・`APP_IPHONE_61`・`APP_IPHONE_58`・`APP_IPHONE_55`・`APP_IPHONE_47`・`APP_IPHONE_40`・`APP_IPHONE_35`、iPad・Mac・Watch・TV・Vision Pro・iMessage の値。**`APP_IPHONE_69` も 6.3 インチの値も無い** | | 仕様で確認 | `ScreenshotDisplayType` |
| 値と端末の対応 | 列挙のページの各値の説明は空で、`APP_IPHONE_67` がヘルプの「Dynamic Island (large)」か、6.3 インチ（medium）をどの値で上げるかは書かれていない | | 本文を探したが記述なし | https://developer.apple.com/documentation/appstoreconnectapi/screenshotdisplaytype |
| 画面の側で上げたものが古い口で見えるか | 画面の側は Asset Library に置く形なので、古い口の GET に今のスクリーンショットが出るかは分からない | | 本文を探したが記述なし | — |

### スクリーンショットの仕様（2026-11-28 のヘルプ）

`docs/research/app-store-screenshots.md`（2026-11-01）の記述から変わっていない: 必須は「iPhone with Dynamic Island (medium display)」を1枚以上（1206×2622 か 1179×2556）、1〜10枚、`.jpeg`・`.jpg`・`.png`、アルファなし。iPhone Duo は「Starting in April 2027, screenshots will be required for any app using the iOS 27.1 SDK or later.」（本文で確認、https://developer.apple.com/help/app-store-connect/reference/app-information/screenshot-specifications ）。

## 問い4: 役割

### 役割の表（`/help/account/access/roles/` の「Apps」の表から、関係する行）

| 機能（表の行の名前） | Account Holder | Admin | App Manager | Developer | Marketing | Customer Support | Finance・Sales |
|---|---|---|---|---|---|---|---|
| Edit App Store details* | Full | Full | Full | — | **Full** | **Full** | — |
| Create app versions | Full | Full | Full | — | Full | — | — |
| Submit apps | Full | Full | Full | — | — | — | — |
| Edit app pricing and availability | Full | Full | Full | — | Read-only | — | — |
| Respond to app privacy questions | Full | Full | Full | — | — | — | — |
| Create in‑app purchases | Full | Full | Full | Full | Full | — | — |
| Submit in‑app purchases | Full | Full | Full | — | — | — | — |
| Create in‑app events | Full | Full | Full | — | Full | — | — |
| Submit in‑app events | Full | Full | Full | — | "Can submit if there’s no app binary in the submission." | — | — |
| Enable server notifications for auto-renewable subscriptions | Full | Full | Full | — | Full | — | — |
| Manage promo codes and promo art | Full | Full | Full | — | Full | — | — |
| Manage internal TestFlight groups and add builds | Full | Full | Full | Full | Full | — | — |
| Manage external TestFlight groups and add builds | Full | Full | Full | Read-only | Read-only | — | — |
| Create, edit, and submit Nominations | Full | Full | Full | — | Full | — | — |
| Respond to customer reviews | Full | Full | — | — | — | Full | — |
| Manage webhooks（Users and Access の表） | Full | Full | Full | — | — | — | — |

"*App Store details include metadata on the App Information page, the platform Version Information page, and the privacy policy URLs."（本文で確認、https://developer.apple.com/help/account/access/roles/ 。表の印と凡例を HTML で突き合わせた）

### 書き込みごとに要る役割

| 書き込み | 文書に書かれた役割 | 確かさ | 出典 |
|---|---|---|---|
| 文言（版と appInfo の言語ごとの欄） | 画面: "Required role: Account Holder, Admin, App Manager, or Marketing."（View and edit app information、Localize app information）。表の「Edit App Store details」は Customer Support も Full で、**ヘルプのページと食い違う** | 本文で確認 | https://developer.apple.com/help/app-store-connect/create-an-app-record/view-and-edit-app-information 、…/localize-app-information |
| 文言の API の口 | エンドポイントのページに役割の記述は無い | 本文を探したが記述なし | post-/patch-v1-appstoreversionlocalizations、post-/patch-v1-appinfolocalizations |
| スクリーンショット（API、App Asset Library） | "To manage the asset library with the App Store Connect API, you need one of the following user roles: `ACCOUNT_HOLDER` `ADMIN` `APP_MANAGER`" | 本文で確認 | https://developer.apple.com/documentation/appstoreconnectapi/understanding-the-app-asset-library |
| スクリーンショット（画面、Asset Library） | "Required role: Account Holder, Admin, App Manager, or Marketing."。**API の文書と食い違う**（Marketing の有無） | 本文で確認 | manage-your-app-store-assets |
| スクリーンショット（古い口） | エンドポイントのページに役割の記述は無い。スクリーンショットは「platform Version Information page」の欄なので、表の「Edit App Store details」に入ると読める | 前半は本文を探したが記述なし、後半は本文からの読み取り | App Screenshot Sets、App Screenshots、platform-version-information |
| Asset Library の画像だけを審査に出す | "Required role: Account Holder, Admin, or App Manager." | 本文で確認 | https://developer.apple.com/help/app-store-connect/manage-submissions-to-app-review/submit-assets-from-asset-library |
| 版を審査に出す | "Required role: Account Holder, Admin, or App Manager."。in-app event・custom product page の提出は Marketing もできるが "Users with the marketing role can’t add app versions to a submission." | 本文で確認 | …/submit-an-app、…/submit-an-in-app-event、…/submit-a-custom-product-page |
| 公開（リリースの方法を選ぶ、手で公開する） | "Required role: Account Holder, Admin, or App Manager." | 本文で確認 | …/select-an-app-store-version-release-option |
| 版にビルドを選ぶ | "Required role: Account Holder, Admin, or App Manager." | 本文で確認 | …/choose-a-build-to-submit |
| 今の Developer の鍵で足りるか | 足りない。Developer は「Edit App Store details」も「Create app versions」も無く、Asset Library の API の役割にも入っていない | 本文で確認（表と文から） | 上の表 |

### 最も狭い役割と、その役割でできてしまうこと

- **文言だけ**: 文書どうしが一致するのは **Marketing**（表と各ページの "Required role" の両方にある）。Customer Support は表にだけあり、ページの "Required role" に無い（本文で確認）。Customer Support のほうが他にできることは少ない（レビューへの返信と Report a Concern。ただしレビューへの返信は公開の書き込み）が、文言を書けるかは試さないと分からない（本文からの読み取り）
- **API でスクリーンショットも**: 文書どおりなら **App Manager** が最も狭い（Asset Library の API の役割は Account Holder・Admin・App Manager だけ）。古い口なら Marketing で通るかもしれないが、役割も止まる時期も書かれていない（本文を探したが記述なし）
- **Marketing でできてしまうこと**（表から）: 版を作る（`POST /v1/appStoreVersions`）、App 内課金と in-app event を作る、**ビルドを含まない提出（in-app event、custom product page）を審査に出す**、自動更新のサブスクリプションのサーバー通知を設定する、プロモコード、内部テストのグループにビルドを足す、Nominations を出す。**版を審査に出すことと、公開することはできない**（本文で確認と本文からの読み取り）。API の `reviewSubmissions` は in-app event などの項目を持てるので（`ReviewSubmissionItemCreateRequest` の関係に `appEvent`・`appCustomProductPageVersion` などがある。仕様で確認）、Marketing の鍵で `POST /v1/reviewSubmissions` が通る道は残る（本文からの読み取り）
- **App Manager でできてしまうこと**: 上に加えて、**版を審査に出す（`reviewSubmissions`・`reviewSubmissionItems`）、手で公開する（`POST /v1/appStoreVersionReleaseRequests`）、版にビルドを選ぶ**、価格と配信、App のプライバシーの答え、外部テスト、ウェブフック、評価のリセット、サブスクリプションの価格、Users and Access（Developer・Marketing の利用者を足せる）（本文で確認、表から）。「呼べないようにする」は鍵の側ではできず、スクリプトと決まりの側でやることになる
- 古い `POST /v1/appStoreVersionSubmissions` は 4.6.1 の仕様に無く、`DELETE /v1/appStoreVersionSubmissions/{id}` だけが `deprecated: true` で残る。審査に出す口は `reviewSubmissions`（`PATCH /v1/reviewSubmissions/{id}` の `submitted: true`）（仕様で確認）

### JWT の `scope` で書き込みを絞れるか

| 問い | 答え | 確かさ | 出典 |
|---|---|---|---|
| POST・PATCH を `scope` に書けるか | 文書の項目の説明は今も "The HTTP `GET` method" と、パス、任意のクエリ。POST・PATCH の例も記述も無い | 本文を探したが記述なし | https://developer.apple.com/documentation/appstoreconnectapi/generating-tokens-for-api-requests |
| 前の調査で分からなかった照合の細部 | クエリを書かないときの照合、ワイルドカード、符号化した括弧は、今も書かれていない。書かれているのは "The order of query parameters isn’t important" と、`limit`・`cursor`・`sort` を無視することだけ | 本文を探したが記述なし | 同上 |
| `scope` が無いとき | "You can use a JWT without a `scope` for any request as long as the role of the API key allows it." | 本文で確認 | 同上 |
| 絞りの効き目 | `scope` は JWT を作る側が書く。鍵（.p8）を持つエージェントは `scope` の無い JWT も作れるので、守れるのは漏れたトークンの被害だけ | 本文からの読み取り | 同上（"If you unintentionally share a token … a limited scope reduces the requests"） |

## 問い5: 版を作る

| 問い | 答え | 確かさ | 出典 |
|---|---|---|---|
| 口 | `POST /v1/appStoreVersions`。属性 `versionString`・`platform`（必須）、任意で `copyright`・`releaseType`・`earliestReleaseDate`・`reviewType`。関係は `app`（必須）、任意で `build`・`appStoreVersionLocalizations` | 仕様で確認 | `AppStoreVersionCreateRequest`、https://developer.apple.com/documentation/appstoreconnectapi/post-v1-appstoreversions |
| 要るか | 公開中の版の文言（プロモーション用テキスト以外）とスクリーンショットを変えるには、編集できる版が要る。"Ensure that the current version status is Ready for Distribution to initiate a new version." 新しい版には今の版の文言が写される（"the metadata from the current version is automatically transferred to the new version"） | 本文で確認 | https://developer.apple.com/help/app-store-connect/update-your-app/create-a-new-version |
| 役割 | "Required role: Account Holder, Admin, App Manager, or Marketing."（表の「Create app versions」も同じ） | 本文で確認 | 同上、役割の表 |
| nu-tori で作る必要 | 版は Xcode Cloud のビルドと開発者の提出の流れで作る前提なら、写すスクリプトが作る必要は無い | 本文からの読み取り | — |

## 問い6: 回数の上限と、送り先のホスト

| 問い | 答え | 確かさ | 出典 |
|---|---|---|---|
| 回数の上限 | 同じ API キーの要求の、直近 60 分の数。応答ごとの `X-Rate-Limit: user-hour-lim:3500;user-hour-rem:500;`（例。"Actual limits can vary."）。超えると 429 `RATE_LIMIT_EXCEEDED` | 本文で確認 | https://developer.apple.com/documentation/appstoreconnectapi/identifying-rate-limits |
| 1回の写しで要る数の目安 | 文言は GET 数回と PATCH 2回。スクリーンショット5枚を全部差し替えると、予約・PUT（JWT なし）・確定・状態の GET・置き場・並べ替え・古い置き場の DELETE で数十回。上限に近づかない | 本文からの読み取り | — |
| API のホスト | `https://api.appstoreconnect.apple.com/` | 仕様で確認 | `openapi.oas.json` の `servers` |
| アップロードの送り先 | 予約の応答の `uploadOperations[].url` で決まる。文書の例は App Asset Library・古い口とも `https://store-030.blobstore.apple.com/…`。ホストの一覧や決まりは書かれていない。送り先は JWT を受けない署名つきの URL | 例は本文で確認、一覧は本文を探したが記述なし | Uploading and managing image assets、Uploading Assets to App Store Connect |
| 処理後の画像の読み返し | `imageAsset.templateUrl` の例は `https://is1.mzstatic.com/image/thumb/…/{w}x{h}bb.{f}` | 本文で確認（例） | Uploading and managing image assets |
| ネットを絞る場所で足すもの | `api.appstoreconnect.apple.com` と、アップロードの送り先。送り先は `store-030` のような番号つきの名前で変わりうるので、名前を1つずつ許す環境では前もって決めきれない。Claude Code on the web のネット Full なら考えなくてよい | 本文からの読み取り | — |

## nu-tori への当てはめ

ここから先は、調べたことから組んだ案で、**決めるのは開発者**。

### 勧める鍵の役割

```mermaid
flowchart TD
  A[何を写すか] --> B{スクリーンショットも API で上げるか}
  B -- いいえ（文言だけ） --> M[チームのキー・役割 Marketing<br/>版を審査に出せない・公開できない]
  B -- はい --> C{非推奨の古い口でよいか}
  C -- はい --> M2[Marketing で古い口を試す<br/>役割も止まる時期も書かれていない]
  C -- いいえ（App Asset Library） --> P[App Manager が要る（文書どおりなら）<br/>審査に出す・公開もできてしまう]
```

- **勧め: 新しいチームのキーを、役割 Marketing で作る**。今の Developer の鍵は読むだけに残す（`scripts/app-store-connect` の `NU_TORI_ASC_*`）。書く鍵は別の頭（例 `NU_TORI_ASC_LISTING_*`）にし、書くスクリプトだけが読む。これは今の Finance・Sales and Reports の鍵と同じ分け方
- Marketing の鍵で文言はすべて写せる見込み（本文で確認、表とページの両方）。Marketing は版を審査に出せず、公開もできない（本文で確認）
- スクリーンショットは、Marketing の鍵で `POST /v1/appAssetLibraryImages` を1回試し、403 なら文書どおり。そのときは (a) 今の wizard の6段目（手で上げる）を残す、(b) 非推奨の古い口を Marketing で試す、(c) App Manager の鍵を作る、のどれかを選ぶ。(c) は審査に出す・公開するがキーの側で止められない
- Marketing の鍵でも、ビルドを含まない提出を審査に出す道、サブスクリプションのサーバー通知の設定、App 内課金・in-app event を作ることは残る（本文からの読み取り）。nu-tori はサーバーで App Store Server Notifications を受けるので、その URL を変えられることは、漏れたときの被害として覚えておく

### サブコマンドの形の案

今の `scripts/app-store-connect` は「GET だけ」を約束しているので、書く道は別のファイルにし、鍵の読み方と JWT の作り方は `require("./app-store-connect")` で借りる（`loadKey`・`signShortLivedJwt` は既に export されている）。

```
scripts/app-store-connect-listing diff                     # 正本と ASC を突き合わせて、違う欄だけを出す（GET だけ。今の Developer の鍵でよい）
scripts/app-store-connect-listing apply --promotional-text # 公開中の版のプロモーション用テキストだけを PATCH（いつでも）
scripts/app-store-connect-listing apply --text             # 編集できる版の文言と、appInfo の名前・サブタイトル・URL を PATCH
scripts/app-store-connect-listing apply --screenshots      # 画像を上げて置き場を作り、並べる（鍵の役割しだい）
```

- **送ってよい口を、メソッドとパスの組で列挙して、それ以外は鍵を付ける前に断る**（今の `ANALYTICS_PATHS` と同じ形）。許すのは `PATCH /v1/appStoreVersionLocalizations/{id}`、`PATCH /v1/appInfoLocalizations/{id}`、（スクリーンショットをやるなら）`POST /v1/appAssetLibraryImages`、`PATCH`・`DELETE /v1/appAssetLibraryImages/{id}`、`POST /v1/appAssetLibraryPlacements`、`DELETE /v1/appAssetLibraryPlacements/{id}`、`POST /v1/appAssetLibraryPlacementOrderingRequests`。**`reviewSubmissions`・`reviewSubmissionItems`・`appStoreVersionReleaseRequests`・`appStoreVersions` の POST・PATCH は列挙しない**。言語の行を足す POST は、`ja` だけの今は要らない
- アップロードの PUT は API のホストの外へ出るので、今の `toApiUrl` の「外へは送らない」と別の道にし、JWT を付けず、`uploadOperations` の `url` だけに送る（本文で確認、JWT を送らない）。送り先のホストの形を確かめるなら、`toSegmentDownloadUrl` のように、最初の観察で決める
- **状態の門**: `--text` と `--screenshots` は、版の `appVersionState` が `PREPARE_FOR_SUBMISSION`・`REJECTED`・`METADATA_REJECTED`・`DEVELOPER_REJECTED`・`INVALID_BINARY` のときだけ進む（`READY_FOR_REVIEW`・`WAITING_FOR_REVIEW` では文言は一部通りうるが、スクリーンショットは通らない）。`--promotional-text` は `READY_FOR_DISTRIBUTION` の版に `promotionalText` だけを送る。appInfo は `state` が同じく編集できるものを選ぶ
- **差分**: 文言は GET の値と正本の文字列の一致で見る。スクリーンショットは、App Asset Library に MD5 が無いので、PNG の中身のハッシュ（と正本の名前）を `referenceName` に入れ、`GET /v1/appStoreVersionLocalizations/{id}/placements?…&sort=placementGroupPosition&include=image` の並びと `referenceName` を正本と比べる。古い口なら `sourceFileChecksum` を比べられる
- 群の名前（`placementGroup`）は書き込まず、参照データから `IPHONE_DYNAMIC_ISLAND_MEDIUM_DISPLAY` の群を引く。上げたあと `specId` が 1206×2622 の仕様かを確かめる
- 字数の上限（名前 30・サブタイトル 30・プロモーション用テキスト 170・説明文 4000・キーワード 100 バイト）は、送る前に `site/src/listing-rule-violations.ts` の検査を通す
- 審査へのメモ（`appStoreReviewDetails.notes`）も同じ形で写せるが、役割の記述が無い（本文を探したが記述なし）ので、Marketing で通るかは試すまで分からない
- JWT に `scope` を入れて書き込みを絞れるかは文書に無い。入れるなら、1回目の写しで `scope` つきの PATCH が通るかを確かめてから決める

### 確かめていないこと

- どの口も呼んでいない。Marketing の鍵で文言の PATCH が通ること、Customer Support の鍵で通るか、Marketing の鍵で App Asset Library と古い口が 403 になるかは、文書と表からの読み取り
- `WAITING_FOR_REVIEW` で変えられる「certain app information」がどの欄か
- 公開中の版に `promotionalText` と他の属性を混ぜた PATCH が、全体で断られるか、一部が無視されるか
- 古いスクリーンショットの口の GET に、画面（Asset Library）で上げたスクリーンショットが出るか。古い口がいつ止まるか
- `ScreenshotDisplayType` の値と端末の大きさの対応、nu-tori の medium の大きさに合う `placementGroup` の名前（参照データを読めば分かる）
- アップロードの送り先のホストが `store-NNN.blobstore.apple.com` の形に限られるか
- `scope` に POST・PATCH を書けるか
- キーワードの上限が 100 バイトか 100 字か（今は狭いバイトで数えている）

## 出典一覧

Apple の API（2026-11-28）
- App Store Connect API の OpenAPI の仕様（4.6.1、2026-11-19）: https://developer.apple.com/sample-code/app-store-connect/app-store-connect-openapi-specification.zip
- Release notes: https://developer.apple.com/documentation/appstoreconnectapi/app-store-connect-api-4-5-1-release-notes 、…/app-store-connect-api-4-6-release-notes 、…/app-store-connect-api-4-6-1-release-notes
- App Store Version Localizations: https://developer.apple.com/documentation/appstoreconnectapi/app-store-version-localizations 、Create: …/post-v1-appstoreversionlocalizations 、Modify: …/patch-v1-appstoreversionlocalizations-_id_ 、AppStoreVersionLocalization.Attributes: …/appstoreversionlocalization/attributes-data.dictionary
- App Info Localizations: https://developer.apple.com/documentation/appstoreconnectapi/app-info-localizations 、Create: …/post-v1-appinfolocalizations 、Modify: …/patch-v1-appinfolocalizations-_id_ 、AppInfoLocalization.Attributes: …/appinfolocalization/attributes-data.dictionary
- App Infos: https://developer.apple.com/documentation/appstoreconnectapi/app-infos 、App Store Versions: …/app-store-versions 、Create an app store version: …/post-v1-appstoreversions
- Managing metadata in your app by using locale shortcodes: https://developer.apple.com/documentation/appstoreconnectapi/managing-metadata-in-your-app-by-using-locale-shortcodes
- App Asset Library: https://developer.apple.com/documentation/appstoreconnectapi/app-asset-library 、Understanding the App Asset Library: …/understanding-the-app-asset-library 、Uploading and managing image assets: …/uploading-and-managing-image-assets 、Placing assets on your App Store surfaces: …/placing-assets-on-your-app-store-surfaces 、Discovering asset specifications: …/discovering-asset-specifications 、Migrating to the App Asset Library: …/migrating-to-the-app-asset-library 、App Asset Library images: …/app-asset-library-images
- Uploading Assets to App Store Connect: https://developer.apple.com/documentation/appstoreconnectapi/uploading-assets-to-app-store-connect 、App Screenshot Sets: …/app-screenshot-sets 、App Screenshots: …/app-screenshots 、ScreenshotDisplayType: …/screenshotdisplaytype
- Review submissions: https://developer.apple.com/documentation/appstoreconnectapi/review-submissions 、App Store version submissions: …/app-store-version-submissions 、App Store Version Release Requests: …/app-store-version-release-requests
- Creating API Keys for App Store Connect API: https://developer.apple.com/documentation/appstoreconnectapi/creating-api-keys-for-app-store-connect-api 、Generating Tokens for API Requests: …/generating-tokens-for-api-requests 、Identifying Rate Limits: …/identifying-rate-limits

App Store Connect ヘルプと役割（2026-11-28）
- 役割の表: https://developer.apple.com/support/roles/ （→ https://developer.apple.com/help/account/access/roles/ ）、Role permissions: https://developer.apple.com/help/app-store-connect/reference/account-management/role-permissions
- App and submission statuses: https://developer.apple.com/help/app-store-connect/reference/app-information/app-and-submission-statuses
- Required, localizable, and editable properties: https://developer.apple.com/help/app-store-connect/reference/app-information/required-localizable-and-editable-properties
- Platform version information: https://developer.apple.com/help/app-store-connect/reference/app-information/platform-version-information
- App and compliance information: https://developer.apple.com/help/app-store-connect/reference/app-information/app-and-compliance-information
- Screenshot specifications: https://developer.apple.com/help/app-store-connect/reference/app-information/screenshot-specifications 、App Store asset statuses: …/reference/app-information/app-store-asset-statuses 、App Store localizations: …/reference/app-information/app-store-localizations
- Manage your App Store assets: https://developer.apple.com/help/app-store-connect/manage-app-information/manage-your-app-store-assets 、Localize app information: …/manage-app-information/localize-app-information 、View and edit app information: …/create-an-app-record/view-and-edit-app-information
- Create a new version: https://developer.apple.com/help/app-store-connect/update-your-app/create-a-new-version 、Choose a build to submit: …/manage-builds/choose-a-build-to-submit
- Submit an app: https://developer.apple.com/help/app-store-connect/manage-submissions-to-app-review/submit-an-app 、Submit assets from Asset Library: …/submit-assets-from-asset-library 、Submit an In-App Event: …/submit-an-in-app-event 、Submit a custom product page: …/submit-a-custom-product-page
- Select an App Store version release option: https://developer.apple.com/help/app-store-connect/manage-your-apps-availability/select-an-app-store-version-release-option
- Product page（App Store の案内）: https://developer.apple.com/app-store/product-page/
