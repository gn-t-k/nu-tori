import Foundation
import NuToriAPI
import NuToriCore
import NuToriTestSupport
import Testing

extension SyncEngineTests {
    @Suite("何ページにも分かれた変更を取りに行き、画面に出すとき")
    struct ShowingPulledRecords {
        static let firstPage =
            #"{"changes":[],"hasMore":true,"nextAfterSequence":1,"startedOn":null}"#
        static let lastPage =
            #"{"changes":[],"hasMore":false,"nextAfterSequence":2,"startedOn":null}"#

        let store: SyncBoxMock<RecordCacheMock>

        init() throws {
            store = try .ok(state: .fixture(hasCompletedInitialPull: true))
        }

        @Test("ページごとには出さず、全部を保存したあとに1回だけ出すこと")
        func showsOnceAfterLastPage() async throws {
            let engine = SyncEngine.fixture(
                store: store,
                transport: .sync(pullPages: [Self.firstPage, Self.firstPage, Self.lastPage]))

            _ = try await engine.sync()

            #expect(store.shows == [.held, .held, .held, .shown])
        }

        @Test("途中で取りに行けなくなっても、それまでに保存した分を出すこと")
        func showsSavedPagesAfterStopping() async throws {
            let engine = SyncEngine.fixture(
                store: store, transport: .sync(pullPages: [Self.firstPage, "壊れた返事"]))

            let result = try await engine.sync()

            #expect(result.ending == .stopped(.unavailable))
            #expect(store.shows == [.held, .shown])
        }

        @Test("途中の保存が失敗して投げるときも、投げる前に出すこと")
        func showsBeforeThrowing() async throws {
            struct Failure: Error {}
            let failing = SyncBoxMock<RecordCacheMock>(
                kinds: .ok(), cache: RecordCacheMock(), cacheFailure: Failure())
            let engine = SyncEngine.fixture(
                store: failing, transport: .sync(pullPages: [Self.firstPage]))

            await #expect(throws: Failure.self) { try await engine.sync() }

            #expect(failing.shows == [.shown])
        }
    }
}
