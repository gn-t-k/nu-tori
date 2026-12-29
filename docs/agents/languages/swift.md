# Swift での当てはめ

アプリの Swift・SwiftUI で、このリポジトリが決めた書き方。機械で確かめられるものは `ios/.swiftlint.yml` と `scripts/check` にあり、ここには書かない。コンポーネントは SwiftUI の View にあたる。

## コーディング

- 非推奨の警告を `@diagnose` で抑えてよいのは、SDK を上げてすぐ直せないときだけ
- 型にだけ意味を持つ整形・判定は、同じファイルの extension に置く

## 画面の状態とプレビュー

### 値を受け取って描く View と、薄い外側に分ける

- 画面は、値を受け取って描く View と、それに値を渡す外側（`<画面>Container`）に分ける。描く View は、状態と今日を値で、操作を閉包で受け取る
- 外側は、読んだものを描く View に渡す値に変えるだけにし、判断を置かない
- 操作した時刻を残す画面は、今を返す閉包（`now: () -> Date`）を受け取る
- 画面の中で進む状態（削除の途中、削除できなかった）は、始めの状態を init で受け取り、外側は最初の状態を渡す。プレビューでその状態を描くため
- ヘルスケアには触れない。許可を求める操作は閉包で、許可の状態は値で受け取る。プレビューの中で許可を求めると、プレビューごと落ちる

### 状態ごとのプレビュー

- 状態の見本（ある状態の画面を描くのに渡す値一式）を、`<View>+Previews.swift` の `extension <View>` の中の `fileprivate enum Sample: CaseIterable` にし、`#Preview("状態ごと", arguments: <View>.Sample.allCases)` で並べる。描く View が受け取る状態の型の場合を、すべて見本に入れる。状態を持たない画面は `#Preview` を1つ置く
- 複数の画面の見本で使う値は、`<型>+PreviewSample.swift` に置く
- ダーク・大きい文字・向きはコードに書かず、キャンバスの Variants（RenderPreview の `previewVariantOverrides`）で見る
- シートで出す画面は、シートに載せず中身を直接描く。載せると、出てくる途中の動きが描かれる
- 見本は画面に渡す値で、`UITestLaunch` はアプリ全体の場面なので、まとめない

## テスト

- List や ScrollView の中の要素は、画面の外にあると作られず `exists` が false になる。送って画面に出してから確かめる（`XCUIApplication+ScrollUntilExists.swift` の `scrollUntilExists`）

### XCUITest の構造

XCTestCase はまとまりを入れ子にできず、クラス名が識別子になるので、次の形にする。

- 条件ごとに1つのクラスを1つのファイルに置き、クラス名とファイル名に経路と条件を書く（`RecordWeightWithoutGoalUITests.swift`）
- 準備（アプリの起動と、条件の状態にするまでの操作）は `setUp` で行う

### 依存の差し替え

- 差し替え用の型は `{依存の名前}Mock`（`WeightRecordStore` → `WeightRecordStoreMock`）にし、テストターゲットの `{依存の名前}Mock.swift` に置く
- 呼び出しを記録する差し替えは class にする。struct は渡した先で写されるので、テスト対象が記録してもテストの手元に残らない
- 成功と失敗の作り方は、その型の static 関数にし、成功は `.ok(...)`、失敗は `.error(_:)` にする
- 引数を確かめるテストは、差し替え用の型を Suite のプロパティに持って `@Test` で参照する
- 複数のテストターゲットが使う差し替えは、`NuToriCore/Sources/NuToriTestSupport/`（テスト用のターゲット。アプリのターゲットは依存しない）に1つずつ置く。同じ差し替えを、テストターゲットごとに作らない
- 端末が送り待ちを送った本文は、`NuToriAPI` の読み口（`SentSyncWrites`）で `SyncWrite` に戻して読み、同期の働きのテストは `SyncWrite` で比べる。線上の名前は生成した型だけが持ち、テストには書かない
- `NuToriAPI` のエンコードのテストは、読み口を通さず、生成した型（`@testable` で見える）で読んで線上の値（ミリ秒の整数など）を比べる。送ると読むが同じ取り違えをしたとき、往復させると通ってしまうため
- UI テストのための差し替え（API、サインイン済みの状態など）は、UI テストがアプリと別のプロセスで動くので、テストターゲットではなくアプリのターゲットの `UITesting/` に置く（API は次の項目の例外）。UI テストは起動の値（`launchEnvironment`）で切り替え、その名前と値は、UI テストのターゲットにも入れる `UITestLaunchValues.swift` の1か所に書く
- API の差し替えは、メモリ上の偽の同期サーバー（`FakeSyncServer`。呼び出しを記録する差し替えではないので `Mock` を付けない）1つにする。書き込みを生成した型で読むため、`NuToriAPI` の中に `#if DEBUG` で囲んで置き、振る舞いを `NuToriAPITests` で確かめる。場面は「初めに置く記録と方針」のデータ（`UITestLaunch.syncScenario()`）で書き、場面を足すときは偽のサーバーに分岐を足さない

### ファイルの置き場所

- Swift Testing のテストは、テストターゲットの中で実装と同じディレクトリ構成にし、`{テスト対象の名前}Tests.swift` にする（`computeWeightTrend` → `ComputeWeightTrendTests.swift`）
