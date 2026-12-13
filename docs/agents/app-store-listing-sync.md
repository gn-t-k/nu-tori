# App Store Connect に掲載情報を写す

`site/` の掲載情報（正本）は、`scripts/app-store-connect-listing` で App Store Connect に写す。いつ写すかは `docs/agents/marketing.md` の「掲載情報の置き場と変える手順」。調べた経緯は `docs/research/app-store-connect-listing-write.md`、決めたことは #1165。

- `diff` は `docs/agents/read-app-store-connect.md` の読むだけの鍵で動く
- 画面から上げたスクリーンショットは `referenceName` が違うので、`diff` には違うと出る。次の版で `apply --screenshots` を回せば入れ替わる
- 鍵は、チームのキーで役割 Marketing（`NU_TORI_ASC_LISTING_KEY_ID`・`NU_TORI_ASC_LISTING_ISSUER_ID`・`NU_TORI_ASC_LISTING_PRIVATE_KEY`）。Marketing は版を作る・ビルドを含まない提出を審査に出す・App 内課金を作るなどができ、送れる口はスクリプトが絞っているので、スクリプトを通さずに API を呼ばない。Mac では `.p8` を `~/.appstoreconnect/private_keys/` に置ける。GitHub には置かない。鍵を作るのは、開発者が Mac で回す `scripts/app-store-connect-listing-key-wizard`
