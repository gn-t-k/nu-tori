# App Store Connect に掲載情報を写す

`site/` の掲載情報（正本）は、`scripts/app-store-connect-listing` で App Store Connect に写す。いつ写すかは `docs/agents/marketing.md` の「掲載情報の置き場と変える手順」。調べた経緯は `docs/research/app-store-connect-listing-write.md`、決めたことは #1165。

- 使い方は引数なしで出る。`diff` は `docs/agents/read-app-store-connect.md` の読むだけの鍵で動き、`apply --promotional-text` は版の外でいつでも回せる。`apply --text` と `apply --screenshots` は編集できる版に写し、審査中・公開待ちのあいだは止まる。Draft Submission に入った版（`READY_FOR_REVIEW`）には `apply --text` だけが写り、`apply --screenshots` は止まる
- 画面から上げたスクリーンショットは `referenceName` が違うので、`diff` には違うと出る。次の版で `apply --screenshots` を回せば入れ替わる
- 鍵は、チームのキーで役割 Marketing（`NU_TORI_ASC_LISTING_KEY_ID`・`NU_TORI_ASC_LISTING_ISSUER_ID`・`NU_TORI_ASC_LISTING_PRIVATE_KEY`）。Marketing は版を作る・ビルドを含まない提出を審査に出す・App 内課金を作るなどができ、送れる口はスクリプトが絞っているので、スクリプトを通さずに API を呼ばない。置き場は、Mac は `.p8` を `~/.appstoreconnect/private_keys/` に置いてシェルの設定に Key ID と Issuer ID、Claude Code on the web は環境 `nu-tori`、Cursor の Cloud Agents は Secrets（`NU_TORI_ASC_LISTING_PRIVATE_KEY` は Runtime Secret）。GitHub には置かない
- 鍵の無い場所で `apply` を呼ぶと `Not authenticated` で止まる。そのときは開発者に、Mac で `scripts/app-store-connect-listing-key-wizard` を回すよう頼む
