# App Store Connect に掲載情報を写す

`site/` の掲載情報（正本）は、`scripts/app-store-connect-listing` で App Store Connect に写す。送れる口はスクリプトの `LISTING_WRITES` に並べたもの（言語の行と審査の詳細の PATCH、スクリーンショットの予約・置き場・並べ替え）だけで、審査に出す・公開する・版を作るは送らない。いつ写すかは `docs/agents/marketing.md` の「掲載情報の置き場と変える手順」。調べた経緯は `docs/research/app-store-connect-listing-write.md`、決めたことは #1165。

- `diff`: 正本と、公開中の版（`live`）・編集できる版（`editable`）の違う欄を JSON で出す。GET だけなので、`docs/agents/read-app-store-connect.md` の読むだけの鍵で動く。`[]` なら違う欄は無い
- `apply --promotional-text`: 公開中の版に、プロモーション用テキストだけを写す。版の外でいつでも変えられる
- `apply --text`: 編集できる版と App 情報（どちらも、編集できる状態の一覧はスクリプト）に、名前・サブタイトル・プライバシーポリシーの URL・プロモーション用テキスト・説明文・キーワード・サポートとマーケティングの URL・審査へのメモを写す。Draft Submission に入った版（`READY_FOR_REVIEW`）にも写せる。審査中・公開待ちのあいだは止まる
- `apply --screenshots`: 編集できる版の日本語の行に、`site/src/app-store-screenshot-images/medium/` の画像を正本の順で置く。Draft Submission に入った版では止まり、その版のスクリーンショットは入っているもののまま残る。画像は App Asset Library に、名前と中身のハッシュを `referenceName` にして上げ、同じ `referenceName` の画像があれば上げ直さない。正本に無い置き場は外す（ライブラリの画像は消さない）
  - 画面から上げた画像は `referenceName` が違うので、`diff` には違うと出る。次の版で `apply --screenshots` を回せば入れ替わる
- `diff` と `apply` は、仮の文の欄が残っていると止まる。`apply` はさらに、作業ツリーが `origin/main` のままのときだけ進み、違うものだけを送り、送ったあとに読み返して違うまま残っていないかを見る。書く行（日本語の行、審査の詳細）が無ければ止まる（行を作る口は持たない）
- 鍵は、チームのキーで役割 Marketing（`NU_TORI_ASC_LISTING_KEY_ID`・`NU_TORI_ASC_LISTING_ISSUER_ID`・`NU_TORI_ASC_LISTING_PRIVATE_KEY`）。Marketing は版を審査に出せず、公開もできないが、版を作る・ビルドを含まない提出を審査に出す・App 内課金を作るなどはできるので、スクリプトを通さずに API を呼ばない。置き場は、Mac は `.p8` を `~/.appstoreconnect/private_keys/` に置いてシェルの設定に Key ID と Issuer ID、Claude Code on the web は環境 `nu-tori`、Cursor の Cloud Agents は Secrets（`NU_TORI_ASC_LISTING_PRIVATE_KEY` は Runtime Secret）。GitHub には置かない
- 鍵の無い場所で `apply` を呼ぶと `Not authenticated` で止まる。そのときは開発者に、Mac で `scripts/app-store-connect-listing-key-wizard` を回すよう頼む
