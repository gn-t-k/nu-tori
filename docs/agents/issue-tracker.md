# Issue管理：GitHub

このリポジトリのIssueと仕様はGitHub Issuesで管理する。

## 運用ルール

下の手順は、クラウドのセッションでも通る `gh api` の REST で書いてある。Mac のセッションでは `gh issue ...`・`gh pr ...` を使ってもよい。クラウドのセッションでの GitHub の扱い（REST に回るもの、添付できないこと、書いたあとの読み直し、サブ Issue と依存関係の API）は `docs/agents/git.md` の「クラウドのセッションで GitHub を操作する」。

- **Issueを作る**：本文をファイルに書き、`jq -n --rawfile b <ファイル> '{title:"...", body:$b, labels:["..."]}' | gh api repos/gn-t-k/nu-tori/issues -X POST --input -`。親の無い Issue には、種類のラベルも付ける（`docs/agents/triage-labels.md` の「種類」）
- **Issueを親のサブ Issue にする**：`gh api repos/gn-t-k/nu-tori/issues/<親>/sub_issues -X POST -F sub_issue_id=<子の DB ID>`。DB ID は `gh api repos/gn-t-k/nu-tori/issues/<子> --jq .id` で取る（`#番号` や `node_id` ではない）。サブ Issue が使えない場合は、子の本文の先頭に `Part of #<親>` と書く
- **本文の長さ**：Issue の本文とコメントは 65,536 文字まで（バイトではなく文字）。仕様のような長い本文は、投稿の前に `python3 -c 'import sys; print(len(open(sys.argv[1], encoding="utf-8").read()))' <ファイル>` で数え、6 万文字を超えたら、ほかの節と重なる図や付録をコメントに分ける
- **Issueを読む**：`gh api repos/gn-t-k/nu-tori/issues/<番号>`（ラベルは `.labels[].name`）と、コメントは `gh api repos/gn-t-k/nu-tori/issues/<番号>/comments`
- **Issueを言葉で探す**：`mcp__github__search_issues`（PR は `mcp__github__search_pull_requests`）に、検索の条件 `repo:gn-t-k/nu-tori` を付けて呼ぶ。`gh search`・`gh issue list --search`・`gh api search/*` は、クラウドのセッションで 403 になる（#572）
- **Issueを一覧する**：`gh api 'repos/gn-t-k/nu-tori/issues?state=open&per_page=100'`。`labels=<名前>` と `state` で絞り込む。PR も混ざるので、`pull_request` のあるものを除く
- **Issueにコメントする**：`gh api repos/gn-t-k/nu-tori/issues/<番号>/comments -X POST -F body=@<ファイル>`
- **ラベルを付ける／外す**：`gh api repos/gn-t-k/nu-tori/issues/<番号>/labels -X POST -f 'labels[]=...'` ／ `gh api repos/gn-t-k/nu-tori/issues/<番号>/labels/<名前> -X DELETE`
- **クローズする**：コメントを付けてから、`gh api repos/gn-t-k/nu-tori/issues/<番号> -X PATCH -f state=closed -f state_reason=completed`

## PRをtriage対象にするか

**PRを要望の受付窓口として扱う：いいえ。**（外部からのPRを機能要望として扱う場合は「はい」にする。`/triage` がこの設定を読む）

「はい」の場合、PRもIssueと同じラベルと状態で扱う。PR もIssueの REST（`issues/<番号>` のコメント・ラベル・状態）で扱え、PR だけのものは `pulls` の REST を使う。

- **PRを読む**：`gh api repos/gn-t-k/nu-tori/pulls/<番号>` と、上の「Issueを読む」のコメント。差分は `gh api repos/gn-t-k/nu-tori/pulls/<番号> -H "Accept: application/vnd.github.diff"`。
- **triage対象の外部PRを一覧する**：`gh api 'repos/gn-t-k/nu-tori/pulls?state=open&per_page=100'` を実行し、`author_association` が `CONTRIBUTOR`、`FIRST_TIME_CONTRIBUTOR`、`NONE` のものだけ残す（`OWNER`／`MEMBER`／`COLLABORATOR` は除く）。
- **コメント／ラベル／クローズ**：上の「運用ルール」の Issue の操作と同じ（番号に PR の番号を入れる）。

GitHubではIssueとPRが同じ番号空間を共有するため、`#42` だけではどちらか分からない。`gh api repos/gn-t-k/nu-tori/issues/42` を読み、`pull_request` があれば PR。

## スキルが「Issue管理に登録する」と言ったとき

GitHub Issueを作る。

## スキルが「該当チケットを取得する」と言ったとき

上の「Issueを読む」の2つを実行する。

## wayfinderの操作

`/wayfinder` が使う。**マップ**は1つのIssueで、その**子**Issueがチケットになる。

- **マップ**：`wayfinder:map` ラベルを付けた1つのIssue。本文にメモ／これまでの決定事項／未解明事項を持つ。上の「Issueを作る」で `labels:["wayfinder:map", "<種類>"]`。種類は `docs/agents/triage-labels.md` の「種類」から選ぶ（`/wayfinder` のスキルは、マップに付くのは `wayfinder:` のラベルだけと言うが、種類は付ける）。
- **子チケット**：GitHubのサブIssueとしてマップに紐づけたIssue（上の「Issueを親のサブ Issue にする」で登録）。サブIssueが使えない場合は、マップ本文のタスクリストに子を追加し、子の本文の先頭に `Part of #<マップ>` と書く。ラベルは `wayfinder:<種類>`（`research`／`prototype`／`grilling`／`task`）。着手したら担当者を作業中の開発者にする。
- **ブロック関係**：GitHubの**ネイティブなIssue依存関係**を使う（UIでも見える正式な表現）。`gh api --method POST repos/<owner>/<repo>/issues/<子>/dependencies/blocked_by -F issue_id=<ブロック元のDB ID>` で依存を追加する。`<ブロック元のDB ID>` はブロック元Issueの数値の**データベースID**（`gh api repos/<owner>/<repo>/issues/<n> --jq .id` で取得。`#番号` や `node_id` ではない）。GitHubは `issue_dependencies_summary.blocked_by`（未解決のブロック元の数。これが実際の関門）を返す。依存関係が使えない場合は、子の本文の先頭に `Blocked by: #<n>, #<n>` と書く。ブロック元がすべてクローズされたらブロック解除とみなす。
- **着手可能なチケットの探し方**：マップの未クローズの子を一覧し（`gh api repos/gn-t-k/nu-tori/issues/<マップ>/sub_issues` のうち `state` が `open` のもの、またはタスクリストの子）、未解決のブロック元があるもの（`issue_dependencies_summary.blocked_by > 0`、または `Blocked by` 行に未クローズのIssueがあるもの）と担当者がいるものを除く。残ったうちマップ上で最初のものを選ぶ。
- **着手宣言**：`gh api repos/gn-t-k/nu-tori/issues/<n>/assignees -X POST -f 'assignees[]=<自分の GitHub のユーザー名>'`。セッションで最初に行う書き込みにする。
- **解決**：上の「Issueにコメントする」で回答を書き、続けて「クローズする」。最後にマップの「これまでの決定事項」に要点とリンクを追記する。

## 調べもののチケットを終える

`/research` は調べたことをファイルに書くところで止まるので、そのあとを次の順で続ける。チケットを閉じたら終わり。

1. 調べたことを `docs/research/<題>.md` に置き、「調査: <結論>（#<チケット>）」のコミットにして PR を出す
2. CI が通ったら merge する
3. チケットに解決コメントを書く。結論と問いごとの答えを書き、調べたファイルは main のリンク（`https://github.com/gn-t-k/nu-tori/blob/main/docs/research/<題>.md`）で指す
4. チケットの本文が、調べたことを使う Issue（親の Issue や、決定を待つ Issue）を名指していたら、その Issue に、解決コメントを指す1行のコメントを足す
5. チケットを閉じる。マップの子なら、上の「wayfinderの操作」の「解決」のとおりマップの索引にも足す

## 作業を先送りする

今はできず、何かが起きてから行う作業（「App Store に出たら人気度を見る」など）は、解決コメントや本文の1行で済ませず、その作業の Issue を作る。起きるのを待つ出来事の Issue をブロック元にして依存を張り（上の「wayfinderの操作」の「ブロック関係」）、人が行う作業なら `ready-for-human`、エージェントが行う作業なら `ready-for-agent` を付ける。先送りを決めた解決コメントからは、作った Issue を指す。

待つ相手を Issue にできないもの（日付、審査の結果、外の出来事）を待っていて、今は誰もすることがない Issue には、状態のラベルに重ねて `waiting` を付け、何をいつまで待つかを本文に書く。待っていたことが起きたかは、`/dispatch` が Issue を振り分けるたびに本文から読み、起きていれば `waiting` を外す（`.agents/skills/dispatch/SKILL.md` の「3. 振り分ける」の「止まっている」）。待つ相手が Issue なら、`waiting` を付けずにブロック元にする。

**Why:** 「[App Store のキーワードの人気度を見る](https://github.com/gn-t-k/nu-tori/issues/595)」で、出てから見る手順を仕様に入れるとだけ解決コメントに書き、開発者に「その時期に気づける？」と直された。ブロックされた Issue にすると、ブロック元が閉じたときに着手できるものとして見える（#612）

## 版のマイルストーン

iOS の版に何が入るかは、マイルストーンで束ねる。版に入るのは、審査に出す時点で main に入っているものなので、版を付ける時機を変更の大きさで分ける。

- 何本もの PR にまたがるもの: 仕様を作るとき（`/to-spec`）に、仕様の Issue に、開発者が決めた版のマイルストーンを付ける。サブ Issue は親の版を引き継ぐので付けない。先に出す版が残っているあいだは、その仕様の `ios/` を変えるチケットを main に入れない。先に出す版を出し終えたと決める Issue を作り、そのチケットのブロック元にする（#1147 が例）
- 1本の PR で済むもの: 前もって付けない。`ios/` を変えた PR（`ios/` の文書だけを変えた PR は除く）が main に入ると、`version-milestone.yml` がそのときの版を PR に付ける。サーバーと `site/` だけの PR は、main に入ると出るので版が付かない
- 次の版に必ず入れたい不具合: 振り分けるとき（`/triage`）に、次に出す版のマイルストーンを Issue に付ける

マイルストーンは2種類ある。

- `iOS <版の番号>`（`iOS 1.3.0`）: その番号の版。審査に出したら閉じる（`docs/agents/ios-release.md` の「審査に出す」）
- `iOS 次の版`: 審査に出してから、版の番号を上げた PR が main に入るまでの置き場。このあいだに main に入った `ios/` の PR を `version-milestone.yml` がここに置き、版の番号を上げた PR が main に入ると、上げた番号のマイルストーンへ移す

次に出す版のマイルストーンは、main の `MARKETING_VERSION` の番号のもの。それが閉じていれば `iOS 次の版`。

付けるのは `gh api repos/gn-t-k/nu-tori/issues/<番号> -X PATCH -F milestone=<マイルストーンの番号>`。番号は `gh api 'repos/gn-t-k/nu-tori/milestones?state=all'` で引き、付ける先のマイルストーンが無ければ `gh api repos/gn-t-k/nu-tori/milestones -f title='<題>'` で作る（題は、版なら `iOS <版の番号>`、置き場なら `iOS 次の版`）。

**Why:** 版に何が入ったかを、審査に出すときに `ios/` を変えた PR から後で組み立てていた。大きいものの `ios/` の変更が先に main に入ると、main から先の版を出せなくなる（#1145）

## 仕様をチケットに切る前に

仕様が、まだ main に入っていない仕様や PR の上に書かれているとき（本文に「#n が main に入ってから始める」とあるときなど）は、チケットを切る前に、その仕様が前提にしている名前・書く順・口を main のコードと突き合わせる。ずれていたら、仕様の本文を直してから切る。

**Why:** 「[仕様: 食事を撮って推定する](https://github.com/gn-t-k/nu-tori/issues/188)」は、帳簿を作り直す仕様がマージされる前に書いたため、帳簿の書く順を古い形で書き、要る口も足りていなかった。

## 不具合のチケットの受け入れ条件

不具合を直すチケット（`/triage` の agent brief、`/to-tickets` の実装チケット）では、直す振る舞いの受け入れ条件を、直す前のコードで赤、直したあとで緑になるテストで書く（「遡って返事が伸び終わったあと、`followsSizeChanges` が false を返す。直す前は true で赤」）。書くときに、今の main で赤になることを確かめる。直したあとも変えない振る舞いを固める条件には、「直す前から緑」と添える。

**Why:** 「[遡っているときは、返事が伸び終わっても、送り直しても、一番下を追い直さない](https://github.com/gn-t-k/nu-tori/issues/510)」の agent brief の条件の1つは、brief を書いたあとに入った変更で、直す前から緑になっていた。実装役はその条件のテストを足し、好みのレビューで消した（#551）。

## 機能の受け入れ条件を地図の形で書く

`/to-tickets` で作るチケットで、ユーザーから見える機能を足す、または入口や見え方を変える受け入れ条件は、検証の地図（`.agents/skills/verify-<アプリ>/features/` の機能のファイル）の項目と同じ形で書く。`/to-spec` の雛形には受け入れ条件の節が無いので、仕様では `Testing Decisions` に同じ形で書く。

機能ごとに ID と1行の振る舞いを置き、その下に入口・前提・見える結果を入れ子にする。入口は、ユーザーがたどり着く入口を全部、アプリの操作と、サーバーにかかるならそのとき端末が呼ぶ API で書く。見える結果は、何をすると何が見えるかを言葉で書き、送るコマンドは実装役が動かして足す。各行が地図のどの節に移るかは、`.agents/skills/verify-<アプリ>/MAP-FORMAT.md` の「Issue の受け入れ条件から移すとき」にある。

```markdown
- [ ] `weight-source-deleted` 取り込み元で消した体重記録が消える
  - 入口：ヘルスケアで、取り込んだ体重を消す。端末は `source_deleted_weight_record` を送る
  - 前提：ヘルスケアから取り込んだ体重記録がある
  - 見える結果：その記録の ID で `source_deleted_weight_record` を送ると `applied`。取りに行くと、その記録の変更が `weight_record_deletion`（`record` は空）になり、`weight_record` としては出ない
```

実装の PR で、この条件を地図に移す（`docs/agents/review.md` の「確かめの回し方」の 3）。サーバーにもアプリにもかかる条件は、両方の地図に移す。地図の無いアプリ（`site/`）では条件が Issue に残る。

実装の前の置き場は Issue の受け入れ条件だけにし、地図には載せない（`/pstack:maintain-verification-skill` が、アプリと食い違う地図をずれとして扱うため。`MAP-FORMAT.md` の、予定の機能を書かない理由）。

**Why:** 受け入れ条件と地図を別の形で書くと、実装役が地図の項目を一から書き直し、条件で決めた入口が地図から漏れる。条件を地図の形で先に書いておけば、実装の PR で移すだけになり、どの入口を通せば受け入れたと言えるかが Issue の段階で決まる（#902）。

## 表の移行のチケットの分け方

1つの仕様で増える・変わる表（Durable Object と D1）は、`/erd-design` でまとめて設計したとおり、1つのチケットでまとめて移行する。記録の種類ごとのチケットはそのチケットのあとに並べ、移行を足さない。

**Why:** 移行は大仕事で、並べたチケットでばらばらに足すと、移行の版の番号と並びの末尾を取り合う（#133 と #135 が同じ版 3 を使った）。経緯は「[サーバーの表を Drizzle で扱うかを決める](https://github.com/gn-t-k/nu-tori/issues/150)」の解決コメント。

## iOS のチケットの分け方

iOS のチケットは、作業する場所で分ける。Mac を閉じているあいだも、クラウドのチケットは Linux のエージェントで進めるため。

| 作業する場所 | 中身 | ラベル | ブロック元 |
| --- | --- | --- | --- |
| クラウド | ロジックのパッケージ、API クライアント、画面のコード、テスト | `ready-for-agent` | 前の実装のチケット |
| Mac | シミュレーターで画面と流れを確かめる（`docs/agents/ios-mac.md`） | `ready-for-agent` と `mac` | 確かめる画面を作る実装のチケット |
| 実機 | TestFlight の版で確かめる（`docs/agents/ios-release.md` の「実機の確認」） | `ready-for-human` | 仕様の Issue（閉じる = main に入り、TestFlight に配られる） |

`/implement-spec` の統括は、走らせるあいだ Mac を開いて置ける日は Mac で、置けない日はクラウドで回す。

- Mac の統括は、`mac` のチケットも拾う。シミュレーターは1台を取り合うので、`mac` のチケットは1枚ずつ流し、並べるのはクラウドのチケットとだけにする。`mac` のチケットの実装役には、`docs/agents/ios-mac.md` を読んで確かめるよう渡す
- クラウドの統括は、クラウドのチケットだけを拾う。`mac` のチケットのブロックが外れたら開発者に知らせ、開発者が Mac の上のエージェントに頼む（外にいる日は、Mac で `claude remote-control --spawn worktree` を動かしてスマホから頼む）
- 実装のチケットは、統合ブランチに取り込んだら、取り込んだ merge のコミットを書いて閉じる。後ろのチケットのブロックを、merge の前に外すため。統合の PR が閉じるのは仕様の Issue だけにし、`mac` のチケットが閉じるまで merge しない（PR の本文に「merge の前に閉じるもの」として並べる）
