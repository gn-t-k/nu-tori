# ウィザード

- 段を書くときは、pstack の `principle-make-operations-idempotent` を読む
- `/wizard` で作るウィザードは macOS の bash 3.2 で動く。ひな形のライブラリ（`STAGES` の印より上）は直さず、段に出た ShellCheck の指摘は直す。書き方の機械で見られる決まりは `scripts/check scripts`（`scripts/wizard-lint`）が見る
- ひな形の `set_secret` はリポジトリの秘密の値だけを置く。GitHub Actions の Environment の秘密の値（ADR-0010）は、段の中で `gh secret set <名前> --env <Environment> --repo gn-t-k/nu-tori` で置く
