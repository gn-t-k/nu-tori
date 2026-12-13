# 地図の機能のファイルの形

`features/` の機能のファイルを足す・直すときの形。`../verify-server/MAP-FORMAT.md` に従い、`verify-server` を `verify-ios` に読み替える。ここには、アプリの地図で違うところだけを書く。

- `How to get to it (user POV)` の入口は、どの画面のどれを押すか（accessibility identifier か、画面に出る文字）で書く。受け入れ条件の入口にある端末が呼ぶ API は、アプリの地図には移さない
- UI テストのある入口は、`$S/ui-test.sh <クラス>` だけを書く。クラスのメソッドの一部だけがその入口に当たるときは、メソッドの名前も書く。テストが確かめる値や画面は書き直さない（受け入れ条件の見える結果も移さない）
- UI テストの無い入口は、`$S/launch.sh "$run" <アカウント> <API の場面>` で開く場面と、MobileBuildMCP で押す要素と、操作のあとに見える要素と値を書く
