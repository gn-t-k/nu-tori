import Foundation
import NuToriCore
import OpenAPIRuntime
import Testing

@Suite("対処した失敗を送るか")
struct HandledFailureTests {
    struct SampleError: Error {}

    @Suite("電波が無いとき")
    struct Unreachable {
        let error: URLError

        init() {
            error = URLError(.notConnectedToInternet)
        }

        @Test("送らないこと")
        func skips() {
            #expect(HandledFailure.reported(error, as: .sync) == nil)
        }
    }

    @Suite("時間切れのとき")
    struct TimedOut {
        let error: URLError

        init() {
            error = URLError(.timedOut)
        }

        @Test("送らないこと")
        func skips() {
            #expect(HandledFailure.reported(error, as: .healthRead) == nil)
        }
    }

    @Suite("接続が切れたとき")
    struct ConnectionLost {
        let error: URLError

        init() {
            error = URLError(.networkConnectionLost)
        }

        @Test("送らないこと")
        func skips() {
            #expect(HandledFailure.reported(error, as: .healthWrite) == nil)
        }
    }

    @Suite("キャンセルされたとき")
    struct Cancelled {
        let error: CancellationError

        init() {
            error = CancellationError()
        }

        @Test("送らないこと")
        func skips() {
            #expect(HandledFailure.reported(error, as: .cacheSave) == nil)
        }
    }

    @Suite("通信が取り消されたとき")
    struct CancelledTransfer {
        let error: URLError

        init() {
            error = URLError(.cancelled)
        }

        @Test("送らないこと")
        func skips() {
            #expect(HandledFailure.reported(error, as: .sync) == nil)
        }
    }

    @Suite("生成したクライアントが取り消した通信を包んで投げたとき")
    struct WrappedCancelledTransfer {
        let error: ClientError

        init() {
            error = ClientError(
                operationID: "pullSyncChanges",
                operationInput: "",
                causeDescription: "Transport threw an error.",
                underlyingError: URLError(.cancelled)
            )
        }

        @Test("送らないこと")
        func skips() {
            #expect(HandledFailure.reported(error, as: .sync) == nil)
        }
    }

    @Suite("生成したクライアントがタスクの取り消しを包んで投げたとき")
    struct WrappedCancellation {
        let error: ClientError

        init() {
            error = ClientError(
                operationID: "pullSyncChanges",
                operationInput: "",
                causeDescription: "Transport threw an error.",
                underlyingError: CancellationError()
            )
        }

        @Test("送らないこと")
        func skips() {
            #expect(HandledFailure.reported(error, as: .sync) == nil)
        }
    }

    @Suite("取り消し以外の通信の失敗のとき")
    struct OtherTransferFailure {
        let error: URLError

        init() {
            error = URLError(.badServerResponse)
        }

        @Test("同期の場所を送ること")
        func reportsSync() {
            #expect(HandledFailure.reported(error, as: .sync) == .sync)
        }
    }

    @Suite("端末のロック中でヘルスケアのデータを読み書きできないとき")
    struct HealthDataLocked {
        let error: NSError

        init() {
            error = NSError(domain: "com.apple.healthkit", code: 6)
        }

        @Test("送らないこと")
        func skips() {
            #expect(HandledFailure.reported(error, as: .healthRead) == nil)
        }
    }

    @Suite("ヘルスケアの許可を利用者が断っているとき")
    struct HealthAuthorizationDenied {
        let error: NSError

        init() {
            error = NSError(domain: "com.apple.healthkit", code: 4)
        }

        @Test("送らないこと")
        func skips() {
            #expect(HandledFailure.reported(error, as: .healthNutritionWrite) == nil)
        }
    }

    @Suite("ヘルスケアの許可をまだ聞いていないとき")
    struct HealthAuthorizationNotDetermined {
        let error: NSError

        init() {
            error = NSError(domain: "com.apple.healthkit", code: 5)
        }

        @Test("読み取りの場所を送ること")
        func reportsHealthRead() {
            #expect(HandledFailure.reported(error, as: .healthRead) == .healthRead)
        }
    }

    @Suite("それ以外の失敗のとき")
    struct OtherFailure {
        let error: SampleError

        init() {
            error = SampleError()
        }

        @Test("同期の場所だけを送ること")
        func reportsSync() {
            #expect(HandledFailure.reported(error, as: .sync) == .sync)
        }

        @Test("キャッシュの保存の場所だけを送ること")
        func reportsCacheSave() {
            #expect(HandledFailure.reported(error, as: .cacheSave) == .cacheSave)
        }
    }
}
