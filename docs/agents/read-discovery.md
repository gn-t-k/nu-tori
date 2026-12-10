# 流入の数を読む

見つけてもらう役（#738）が読む、検索・App Store・LP の流入の数と、Apple Ads の数。鍵は、クラウドの環境 `nu-tori-discovery` にだけ置く。`nu-tori`・`nu-tori-finance`・Mac には置かないので、ほかの場所で呼ぶと `Not authenticated` で止まる。流入のあと入れた人が使い始めたかは、同じ環境で `docs/agents/read-posthog.md` のとおりに読む。Search Console・App Store Connect・Cloudflare の鍵を作り直すとき、申し込みが止まったときは `scripts/discovery-analytics-wizard` を、Apple Ads の鍵が無いか作り直すとき、`appleid.apple.com` か `api.ads.apple.com` に届かずに止まったときは `scripts/apple-ads-wizard` を、開発者に Mac で回すよう頼む。調べた経緯は `docs/research/search-console-agent-access.md`・`docs/research/app-store-connect-analytics.md`・`docs/research/cloudflare-web-analytics.md`・`docs/research/apple-ads-agent-access.md`。

- **数字は公開のリポジトリに書かない**。読んだ件数・率・順位・検索語・キーワードの人気度は、ファイル・Issue・PR・コミット・コメントに書かず、週の報告は `nu-tori-ops` に置く。リポジトリに書くのは、読めたか、何行返ったか、断られた理由まで
- 数の増減を読んで判断する前に、pstack の `principle-explain-the-number` を読む
- Search Console: `scripts/search-console sites`（サービスアカウントが見られるプロパティ。権限の確かめに使う）、`scripts/search-console query '<JSON>'`（`sc-domain:nu-tori.app` の Search Analytics。JSON は `startDate`・`endDate`・`dimensions`・`rowLimit` などの本文のまま）。数は2〜3日遅れ、`"dataState":"all"` で固まる前の日も入る。検索語は、少ない件数の語が人を指しうるので、報告にも件数の多い語と集計までを書く
  - 鍵: `NU_TORI_GSC_SERVICE_ACCOUNT_KEY`（サービスアカウントの JSON 鍵を base64 の1行にしたもの）。サービスアカウントは Search Console の `nu-tori.app` に Permission `Restricted` で足してあり、スクリプトは `webmasters.readonly` だけを求める
- App Store Connect: 表示回数・プロダクトページの閲覧・流入元は、Analytics Reports の App Store Discovery and Engagement のレポートの TSV で読む。たどり方:
  1. `scripts/app-store-connect get '/v1/apps/6816842705/analyticsReportRequests' --analytics`（`accessType` が `ONGOING` の申し込みの ID）
  2. `get '/v1/analyticsReportRequests/<申し込み>/reports?filter[name]=App Store Discovery and Engagement Detailed' --analytics`（どのサイト・アプリから来たかの `Source Info` は Detailed にだけある。Detailed は5人に満たない行を省く）
  3. `get '/v1/analyticsReports/<レポート>/instances?filter[granularity]=DAILY' --analytics`（`WEEKLY`・`MONTHLY` もある）
  4. `get '/v1/analyticsReportInstances/<instance>/segments' --analytics` で segment の ID を知り、`scripts/app-store-connect segment <segment>` で TSV を出す
  - 数え方: 表示回数は `Event` が `Impression` の `Counts`、プロダクトページの閲覧は `Event` が `Page view` で `Page Type` が `Product page` の `Counts`、流入元は `Source Type`
  - segment の一覧が返す `url` は署名つきなので、公開の場所に貼らない。`segment` が落とす先のホストが違うと言って止まったら、返ったホストを確かめてスクリプトを直す
  - 申し込みは、長く読まないと `stoppedDueToInactivity` になり、Admin のキーで出し直すまでレポートが増えない。見つけたら開発者に `scripts/discovery-analytics-wizard` の5の段を頼む
  - 鍵: `NU_TORI_ASC_SALES_KEY_ID`・`NU_TORI_ASC_SALES_ISSUER_ID`・`NU_TORI_ASC_SALES_PRIVATE_KEY`（チームのキーで役割 Sales and Reports。`.p8` を base64 の1行に）。この役割は販売レポート（お金の数字）も読めるので、スクリプトは Analytics Reports の口のほかへは送らない
- Cloudflare: `scripts/cloudflare web-analytics [何日前から]`（既定 7、93 まで）。`nu-tori.app` のボットでない読み込みを、日・ページのパス・参照元のホストとパスごとに、ページビュー（`count`）と、ほかのサイトか直接来た訪問（`sum.visits`）で返す。クエリ文字列（UTM）は取れない。データセットは Beta なので、名前や次元が変わったら問い合わせを直す
  - 鍵: `NU_TORI_CLOUDFLARE_ANALYTICS_READ_TOKEN`（アカウントのトークンで `Account Analytics Read` だけ）。アカウントの ID はトークンから引く。Workers Logs を読めるサーバーの `NU_TORI_CLOUDFLARE_READ_TOKEN` は、この環境に置かない
- Apple Ads: キーワードの人気度（1〜5）、推奨キーワード、広告の表示・タップ・インストール・費用は、`scripts/apple-ads` で読む（Apple Ads Platform API）。費用（金額）は、読んだセッションの中で使うだけにし、ops の週の報告にもダッシュボードにも書かない。開発者に Apple Ads の画面を開いてもらうのは、スクリプトが鍵かネットの許可が無いこと以外の理由で止まったときにする
  - `scripts/apple-ads get /v1/acls`（読める広告アカウントと役割。権限の確かめに使う）、`scripts/apple-ads query '<パス>' '<JSON>'`（人気度は `/v1/insights/apps/search-term-popularity/query`、推奨キーワードは `/v1/suggestions/keywords/query`、レポートは `/v1/reports/apps/{campaigns|adgroups|keywords|searchterms}/query`。JSON の形は https://developer.apple.com/documentation/apple-ads-platform-api からたどるその口のページ）
  - 読む口だけを送る。予算・入札・停止・推奨の適用は、開発者が画面で決める
  - 鍵: `NU_TORI_APPLE_ADS_CLIENT_ID`・`NU_TORI_APPLE_ADS_TEAM_ID`・`NU_TORI_APPLE_ADS_KEY_ID`・`NU_TORI_APPLE_ADS_PRIVATE_KEY`（ES256 の秘密鍵の PEM を base64 の1行に）。API ユーザーの役割は、画面では「APIアカウント読み取り専用」で、`/v1/acls` の roles では `API Read Only` と返る。鍵に期限は無く、client secret はスクリプトが呼ぶたびに作るので、作り直すのは漏れたときと、API 用の Apple Account を替えたときだけにする
