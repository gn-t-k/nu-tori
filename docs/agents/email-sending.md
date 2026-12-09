# `nu-tori.app` からメールを送る

`nu-tori.app` のメールは Google Workspace で受けて送る（#649 の「メールの窓口」。DNS の値と理由は #651 の解決コメント）。DNS は Cloudflare のダッシュボードで手で置き、リポジトリには宣言を持たない。

- `@nu-tori.app` を差出人にして送る道具（メルマガ、自動返信、Worker からのメールなど）を足すときは、同じ作業で、その道具を SPF と DKIM に足す
  - SPF: `v=spf1` で始まる TXT レコードは1つだけにし（2つあると SPF が失敗する）、そのレコードに道具の `include:` を書き足す。中で DNS を引くのは 10 回まで
  - DKIM: 道具が示す `<セレクタ>._domainkey` のレコードを新しく置く。Google の `google._domainkey` には触らない
- 足し忘れは DNS の値からは分からず、受け取った側で DMARC に通らなくなって初めて出る。報告は、その道具で実際に送った日（UTC）の分が、翌日に届く。道具を足したら、その道具で1通送り、届いたころに `scripts/cloudflare dmarc` でその送り元の行が SPF・DKIM・DMARC に通っているかを読む。道具を足した PR の merge より後の作業になるので、確かめる Issue を `ready-for-agent` で作り、PR の本文から指す
