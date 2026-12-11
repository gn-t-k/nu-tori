# お金の数字を読む

月の固定費と予算の残りは、非公開の Artifact のダッシュボード「nu-tori のお金」（https://claude.ai/artifact/HsGSVBjymQjzaGhqSHPCRH 、Dashboard の型）に、月に1行ずつ書く。式と取る先の正本は #591 の解決コメントと、#759・#760 の閉じたときのコメント。

```mermaid
flowchart LR
  T["定期のタスク"] -->|"scripts/finance cloudflare 前の月<br/>scripts/finance app-store 前の月"| D["ダッシュボードの months"]
  P["開発者がセッションで伝える<br/>Anthropic の額・CAC の時間・予算・年額のもの"] -->|"Claude が書き換える"| D
  P --> S["ダッシュボードの settings"]
```

- **数字はダッシュボードにだけ書く**。リポジトリのファイル・Issue・PR・コミット・コメント・ログに、金額を書かない。`scripts/finance` の出力は呼んだセッションの中だけで使い、ファイルに残さない（アップロードに使った JSON は、上げたらすぐ消す）
- 費用の増減を読んで判断する前に、pstack の `principle-explain-the-number` を読む
- Cloudflare: `scripts/finance cloudflare <YYYY-MM>`。その月に使った額は、従量の分（日ごとの行のうち、その月の日の分）と、定額の契約の月あたりの額の合計。払った額（billing/history）にしないのは、請求書がドメインの年額も含み、年額 ÷ 12 と二重に数えるため（#760）
- App Store: `scripts/finance app-store <YYYY-MM>`。式の正本は #591 の解決コメント。人数・解約・新しく入った人は PostHog でなくこのレポートから数える。月末の人数・解約率・1人あたりの粗利・CAC は、ダッシュボードのページが月の行から出す
- 鍵は、クラウドの環境 `nu-tori-finance` にだけある `NU_TORI_CLOUDFLARE_BILLING_READ_TOKEN`（アカウントのトークンで `Billing Read` だけ）。アカウントの ID はトークンから引く。ほかの環境では `Not authenticated` で止まる。ほかに `NU_TORI_ASC_FINANCE_KEY_ID`・`NU_TORI_ASC_FINANCE_ISSUER_ID`・`NU_TORI_ASC_FINANCE_PRIVATE_KEY`（App Store Connect の役割 Finance のキー）と `NU_TORI_ASC_FINANCE_VENDOR_NUMBER`（販売レポートの `filter[vendorNumber]`。App Store Connect の「Payments and Financial Reports」の左上の番号）があり、`scripts/finance app-store` で使う
- 定期のタスクは「nu-tori のお金: 前の月の固定費とサブスクリプションの数字を書く」（`trig_01Mudhdy293FZCTT2AQ8Rff1`、環境 `nu-tori-finance`、毎回新しいセッション、毎月2日 3:00）。手順はスキル `monthly-finance`
- Anthropic の利用額は API で読めない（個人の組織で Admin API が使えない、#759）。開発者が Console の `nu-tori-production` の額を伝えたら、その月の行の `anthropic_usd` と `anthropic_from` を書く。CAC の時間（その月に人を得るのに使った時間）を伝えたら、`acquisition_hours` と `acquisition_hours_from` を書く。予算・年額のもの（Apple Developer の年会費、ドメイン）・始めた月・為替は `settings` の行の `value` と `from` を書き換える。ページに入力欄は作らない
- ダッシュボードの数字を書き換えるとき（どのセッションからでもよい）: ArtifactData の get で `datasets/months` か `datasets/settings` を読み、`version` と `source.url`（`/_blob/<32桁の id>`）を控える。Artifact の read に url とその id を `path` で渡して JSON を取る。直した JSON をスクラッチパッドに書き、Artifact の publish に `url`・`file_path`・`asset: true` を渡して上げる。返った url を ArtifactData の update でデータセットに `{"source": {"kind": "file", "url": "<新しい url>", "name": "<ファイル名>"}, "updated": {"at": "<今の ISO 時刻>", "by": "<書いたもの>"}}` として書き（`if_version` に控えた `version`）、古い JSON を Artifact の delete（`url` と、`path` に古い id）で消し、手元の JSON も消す。ページ（`files/index.html`）を変えたら、`data/users/me` の `check` を読んで確かめる
