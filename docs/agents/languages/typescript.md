# TypeScript での当てはめ

サーバーと site の TypeScript で、このリポジトリが決めた書き方。

## コーディング

### 道具

- 好みのうち機械で確かめられるものは、oxlint のルールにして `.oxlintrc.json` で有効にし、この文書には書かない。組み込みのルールに無いものは、oxlint の JS プラグインで独自のルールを書く。理由は、独自のルールならメッセージに書き、組み込みのルールならコミットメッセージに書く

### ファイルと公開するもの

- 関数は、単体なら1つのファイル（`foo.ts`）にする。純関数やテストのように並べるファイルが要るときだけ、`foo/` のディレクトリにし、入口の `foo/index.ts` から再 export する（`foo/foo.ts`、`foo/foo.test.ts`、`foo/foo.mock.ts` を並べる）

### 関数は処理の流れで分ける

- タグ付きユニオンと失敗は ts-pattern の `match(...)` で分ける（`switch` と `.otherwise()` は Lint が落とす）

### 失敗の扱い

- 呼び出し側が失敗の種類によって振る舞いを変えるもの（受け口で状態コードを変える、など）は、`@praha/byethrow` の Result で返す。基盤の障害と設定の誤りは throw し、受け止めずに Sentry に任せる
- byethrow の使い方は skill の `byethrow` で docs を引く
- Result は `R.pipe` の中で byethrow の道具（`andThen`・`map`・`mapError`・`orElse`・`andThrough`・`do`／`bind`・`sequence`／`collect` など）でつなぐ。値と失敗を取り出すのは、受け口で応答に直すところだけにする
- 独自のエラーのクラスを作るのは、呼び出し側かテストが見分けるときだけにし、見分けないものは `new Error(...)` にする
- その関数だけが返す・投げるエラーは、関数と同じファイルの下に置き、関数と一緒に export する。2つ以上の関数が返すようになったら、`{エラー名のケバブケース}.ts` に切り出す
- 関数の失敗のユニオンには名前を付けず、戻り値の型に直に書く。呼び出し側で型が要るときは `R.InferFailure<typeof 関数>` で取り出す

```ts
export const exchangeAppleAuthorizationCode = async (
  apple: AppleCredentials,
  authorizationCode: string,
): R.ResultAsync<string, AppleAuthorizationCodeRejectedError> => { ... };

export class AppleAuthorizationCodeRejectedError extends ErrorFactory({
  name: "AppleAuthorizationCodeRejectedError",
  message: "Apple が認可コードを受け付けなかった",
}) {}
```

- 外部のライブラリが投げるもののうち一部だけを Result の失敗にするときは、Promise の `.then` の2つ目の引数で分け、ほかは throw し直す（`R.try` の `catch` の中で throw し直すと、`byethrow/no-throw-in-callback` が落とす）

```ts
authentication.api.signInSocial(...).then(
  (signedIn) => R.succeed(signedIn),
  (error: unknown) => {
    if (error instanceof APIError && error.status === "UNAUTHORIZED") {
      return R.fail(new AppleIdTokenRejectedError({ cause: error }));
    }
    throw error;
  },
);
```

## テスト

### 依存の差し替え

- モジュールから export された関数を差し替えるときは、mock のファイルを作る。テスト対象に渡すコールバックは、その場で `vi.fn()` を書く
- mock のファイルでは、使う側が読み込む入口（`./index`）を `import * as module` で読み込み、`vi.spyOn(module, "関数名")` で差し替える
- `mockXxxOk`・`mockXxxError` の `Xxx` は、差し替える関数の名前に対応させる（`createDatabase` → `mockCreateDatabaseOk`）
- `mockXxxOk` の上書きの引数は `overrides`（`Partial<…>`）にする
- `mockXxxOk`・`mockXxxError` はスパイを return する。見本は `server/src/auth/exchange-apple-authorization-code/exchange-apple-authorization-code.mock.ts`
- 返し方は、差し替える関数に合わせる。Result を返す関数は、成功も失敗も Result で返す（Promise に包んだ Result なら `mockResolvedValue(Result)`、同期の Result なら `mockReturnValue(Result)`）。Result を使わない関数は、Promise を返すなら `mockResolvedValue`・`mockRejectedValue`、同期なら `mockReturnValue`・`mockImplementation(() => { throw error; })`
- 呼び出しの引数を確かめるテストは、`let spy: ReturnType<typeof mockXxxOk>` で型を付け、`beforeEach` で代入して `test` で参照する。結果だけを確かめるテストは、`beforeEach` で `mockXxxOk()` を呼ぶだけにし、spy を持たない

### ファイルの置き場所

- テストは、実装と同じディレクトリに `{機能名}.test.ts` で置く
- mock は、差し替える依存の実装と同じディレクトリに、`{依存の機能名}.mock.ts` で置く
- テスト用のデータは、対象のモジュールの下の `testing/` に置く

### 日時は実行環境に左右されない形で確かめる

- `TZ=UTC LC_ALL=en_US.UTF-8 pnpm exec vitest run ...` のようにタイムゾーンとロケールを変えても通ることを確かめる
- Workers の実行環境の中で回すテスト（`server/`）では、タイムゾーンは `TZ` に寄らず UTC になり、ロケールだけが `LC_ALL`・`LANG` に従う。`LC_ALL=en_US.UTF-8` と `LC_ALL=ja_JP.UTF-8` で通ることを確かめる
