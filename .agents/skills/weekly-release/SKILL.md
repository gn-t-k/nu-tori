---
name: weekly-release
description: 毎週水曜に、その時点の main のアプリを App Store に出す手前まで整え、開発者に「Submit for Review」を押してもらう。予定のタスクで動かすとき、または開発者に「今すぐ出して」と頼まれたときに使う。
---

# 毎週のリリース

その時点の main に入っているアプリを、そのまま次の版にする。どの機能をどの版に入れるかは決めない。開発者の手は、Draft Submission の「Submit for Review」を押すことだけにする。審査に通ったら、段階的リリースで自動で公開される。決まりの正本は `docs/agents/ios-release.md` の「App Store に出す」。

```mermaid
flowchart LR
  P["plan で今週出すかを決める"] -->|prepare| C["出すビルドを確かめる"]
  C --> N["新機能の文を書く"]
  N --> R["prepare で版を整え<br/>掲載情報を写す"]
  R --> M["版のマイルストーンを閉じ<br/>次の版の番号に上げる PR"]
  M --> T["プロジェクトに<br/>Submit を頼む"]
  P -->|ほかの答え| S["1行で知らせて終わる"]
```

## 1. 今週出すかを決める

`origin/main` の作業ツリーで回す（`git fetch origin main && git checkout --detach origin/main`）。

```bash
scripts/app-store-connect-release plan > /tmp/release-plan.json
```

`decision.name` で分ける。`decision.reason` をそのまま知らせに使ってよい。

- `in-review`: 審査中か、審査に出すのを待っている版がある。`READY_FOR_REVIEW`（Draft Submission に入れたが押していない）なら、開発者に Submit をもう一度頼む。ほかは「審査中なので今週は出さない」と1行で知らせて終わる
- `version-not-bumped`: 先週の版の番号を上げる PR が main に入っていない。下の「5」の項目2で出した PR を探し、merge の条件がそろっていれば merge して、次の水曜を待つ。そろわない理由を1行で知らせる
- `no-build`: main の最後のアプリの変更に、TestFlight に届いたビルドがまだ無い。Xcode Cloud の check run（`docs/agents/read-app-store-connect.md`）を見て、落ちていればその理由を、動いていれば「ビルド待ち」と知らせて終わる。開発者に頼まれた回なら、ビルドが届くのを待ってから 1 からやり直す
- `no-changes`: 前に出した版のあとに、アプリに入る変更が無い。「今週は出すものが無い」と1行で知らせて終わる
- `prepare`: 番号の上げ忘れ（`docs/agents/ios-release.md` の「審査に出す」の版の番号）かを見る。下の「3」で読む PR に使う人に見える機能を足したものがあり、`mainVersion` の2つ目が `lastSubmitted.versionString` と同じなら上げ忘れ
  - 上げ忘れのとき: `bump minor` で上げる PR を下の「5」の項目2・3と同じ形で出して merge する。上げ直したのでビルド待ちと知らせ、`send_later` で2時間後にこのスキルを頭から回し直す
  - そうでないとき: 2 へ進む

## 2. 出すビルドを確かめる

`candidate` のビルドで、`docs/agents/ios-release.md` の「出すビルドを確かめる」を全部回す。どれかが落ちたら版を整えずに止まり、落ちた項目と直す道を知らせる（直すのはふつうの PR で、次の水曜に出る）。

## 3. 新機能の文を書く

開いている `iOS <版>` のマイルストーンのうち、`mainVersion` 以下の番号のもの（`docs/agents/issue-tracker.md` の「版のマイルストーン」。2つ目を上げ直した週は、上げる前の番号のものにも PR が残る）の、merge 済みの PR を読み、App Store の「What's New in This Version」に載せる文を `/tmp/whats-new.txt` に書く。

- 使う人に見える変化だけを、使う人の言葉で、短い箇条書きにする。用語は `GLOSSARY.md` に従い、画面の文言と合わせる
- 中の作り替え・テスト・依存の更新は書かない。見える変化が無い週は「細かな改善と不具合の修正を行いました。」の1行にする
- 隠したまま入っている途中の機能（`docs/agents/issue-tracker.md` の「何本もの PR にまたがる機能」）は書かない
- 記録の中身や開発者の健康データは書かない（`AGENTS.md` の「公開リポジトリ」）

## 4. 版を整える

```bash
scripts/app-store-connect-release prepare --build <candidate.id> --whats-new /tmp/whats-new.txt
scripts/app-store-connect-listing apply --text
scripts/app-store-connect-listing apply --screenshots
scripts/app-store-connect-listing diff
scripts/app-store-connect-release prepare --build <candidate.id> --whats-new /tmp/whats-new.txt --add-for-review
```

- `prepare` は、編集できる版を作るか番号を合わせ、ビルド・自動の公開・段階的リリース・新機能の文を入れる。`--add-for-review` を付けた2回目で Draft Submission に入れる（掲載情報を写してから入れる理由は `docs/agents/ios-release.md` の「掲載情報と設定を入れる」）。審査に出す操作は送らない。鍵は役割 App Manager（`docs/agents/ios-release.md` の「鍵」）
- 出力の `手でやること` が空でなければ、その行を知らせに入れる
- 掲載情報を写す2つは `docs/agents/app-store-listing-sync.md`。正本と同じ欄は送らないので、掲載情報を変えていない版でも回す。`diff` に `editable` の行が出なければよい
- 2回回しても同じ形に収まるので、途中で止まったら頭から回し直してよい

## 5. 版のマイルストーンを閉じ、次の版の番号に上げる

1. 「3」で読んだマイルストーンを閉じる（`gh api repos/gn-t-k/nu-tori/milestones/<番号> -X PATCH -f state=closed`）。そのあとの PR の置き場は `docs/agents/issue-tracker.md` の「版のマイルストーン」
2. `claude/bump-version-<次の版>` のブランチで `scripts/app-store-connect-release bump patch` を回し、コミットして PR を出す（`docs/agents/git.md`）。本文の `## Why` は「<mainVersion> を審査に出す準備をしたので、次のビルドを次の版の番号で組む」
3. `docs/agents/review.md` の「フェーズ1」の条件をそろえて merge する

## 6. 開発者に Submit を頼む

`post_message` でプロジェクトのチャットに1通、日本語で書く。

- 1行目は「今週の版 <mainVersion> を審査に出す準備ができました。App Store Connect の Draft Submissions を開いて Submit for Review を押してください」。リンクは `https://appstoreconnect.apple.com/apps/6816842705/distribution`
- 入るもの: 3 の文をそのまま
- 前に出した版のあとにエージェントが merge したフェーズ2の PR（`agent-merged` のラベル）があれば、何を変えたかを平易に並べ、「TestFlight のビルド <番号> で困ったことが無ければ押してください」と添える
- `手でやること` があれば、押す前にやることとして並べる
- Issue と PR は番号だけで呼ばず、何をするものかを書く

## 審査で却下されたら

指摘の文と返事は `docs/agents/ios-release.md` の「審査に出す」のとおり Issue に残す。直したら、次の水曜を待たずにこのスキルを頭から回してよい。直した main は次の版の番号になっているので、`prepare` が却下された版の番号を main の番号に書き換えてから、新しいビルドを付ける。マイルストーンの扱いは `docs/agents/ios-release.md` の「審査に出す」。
