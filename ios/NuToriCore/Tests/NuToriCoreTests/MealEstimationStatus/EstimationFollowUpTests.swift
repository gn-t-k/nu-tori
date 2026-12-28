import Foundation
import NuToriAPI
import NuToriCore
import NuToriTestSupport
import Testing

@Suite("送ったあと、推定を待って取りに行く")
struct EstimationFollowUpTests {
    static let mealId = "00000000-0000-4000-8000-0000000000f1"

    static func statusPage(_ status: String, sequence: Int) -> String {
        """
        {"changes":[
          {"sequence":\(sequence),"kind":"meal_estimation_status","recordId":"\(mealId)",
           "record":{"mealId":"\(mealId)","status":"\(status)"}}
        ],"hasMore":false,"nextAfterSequence":\(sequence),"startedOn":null}
        """
    }

    static let dishId = "00000000-0000-4000-8000-0000000000d1"

    static func dishStatusPage(_ status: String, sequence: Int) -> String {
        """
        {"changes":[
          {"sequence":\(sequence),"kind":"dish_estimation_status","recordId":"\(dishId)",
           "record":{"dishId":"\(dishId)","status":"\(status)"}}
        ],"hasMore":false,"nextAfterSequence":\(sequence),"startedOn":null}
        """
    }

    @Suite("推定し直しを待つ料理が、何回か取りに行くうちに推定できたとき")
    struct DishEstimatedSoon {
        let clock: WaitingClock
        let transport: ClientTransportMock
        let engine: SyncEngine
        let followUp: EstimationFollowUp

        init() async throws {
            clock = WaitingClock()
            let store = try SyncBoxMock.ok()
            transport = .sync(pullPages: [
                EstimationFollowUpTests.dishStatusPage("estimating", sequence: 1),
                EstimationFollowUpTests.dishStatusPage("estimating", sequence: 2),
                EstimationFollowUpTests.dishStatusPage("estimated", sequence: 3),
            ])
            engine = .fixture(store: store, transport: transport)
            _ = try await engine.sync()
            followUp = .whileOpen(
                startedAt: clock.now(), cache: store, now: clock.now, wait: clock.wait)
        }

        @Test("数秒おきに取りに行き、推定中の料理が無くなったらやめること")
        func pollsUntilEstimated() async throws {
            try await followUp.run { try await engine.sync() }

            #expect(try transport.pullQueries.count == 3)
            #expect(clock.waits == [.seconds(3), .seconds(3)])
        }
    }

    @Suite("翌日に推定の料理だけがあるとき")
    struct DishDeferredOnly {
        let clock: WaitingClock
        let followUp: EstimationFollowUp

        init() async throws {
            clock = WaitingClock()
            let store = try SyncBoxMock.ok()
            let engine = SyncEngine.fixture(
                store: store,
                transport: .sync(pullPages: [
                    EstimationFollowUpTests.dishStatusPage("deferred_to_next_day", sequence: 1)
                ]))
            _ = try await engine.sync()
            followUp = .whileOpen(
                startedAt: clock.now(), cache: store, now: clock.now, wait: clock.wait)
        }

        @Test("待たずに、取りに行かないこと")
        func doesNotPoll() async throws {
            try await followUp.run {
                Issue.record("取りに行った")
                return nil
            }

            #expect(clock.waits.isEmpty)
        }
    }

    @Suite("推定中の食事が、何回か取りに行くうちに推定できたとき")
    struct EstimatedSoon {
        let clock: WaitingClock
        let transport: ClientTransportMock
        let engine: SyncEngine
        let followUp: EstimationFollowUp

        init() async throws {
            clock = WaitingClock()
            let store = try SyncBoxMock.ok()
            transport = .sync(pullPages: [
                EstimationFollowUpTests.statusPage("estimating", sequence: 1),
                EstimationFollowUpTests.statusPage("estimating", sequence: 2),
                EstimationFollowUpTests.statusPage("estimated", sequence: 3),
            ])
            engine = .fixture(store: store, transport: transport)
            _ = try await engine.sync()
            followUp = .whileOpen(
                startedAt: clock.now(), cache: store, now: clock.now, wait: clock.wait)
        }

        @Test("数秒おきに取りに行き、推定中の食事が無くなったらやめること")
        func pollsUntilEstimated() async throws {
            try await followUp.run { try await engine.sync() }

            #expect(try transport.pullQueries.count == 3)
            #expect(clock.waits == [.seconds(3), .seconds(3)])
        }
    }

    @Suite("推定中のまま、送ってから1分たったとき")
    struct StillEstimatingAfterAMinute {
        let clock: WaitingClock
        let transport: ClientTransportMock
        let engine: SyncEngine
        let followUp: EstimationFollowUp

        init() async throws {
            clock = WaitingClock()
            let store = try SyncBoxMock.ok()
            transport = .sync(pullPages: [
                EstimationFollowUpTests.statusPage("estimating", sequence: 1)
            ])
            engine = .fixture(store: store, transport: transport)
            _ = try await engine.sync()
            followUp = .whileOpen(
                startedAt: clock.now(), cache: store, now: clock.now, wait: clock.wait)
        }

        @Test("送ってから1分で取りに行くのをやめ、ふだんの時機に任せること")
        func stopsAfterAMinute() async throws {
            try await followUp.run { try await engine.sync() }

            #expect(clock.waits.count == 20)
            #expect(try transport.pullQueries.count == 21)
        }
    }

    @Suite("推定し直しているまま、送ってから1分を過ぎたとき")
    struct RetryingAfterAMinute {
        static func followUp(estimatedAtPull estimatedPull: Int) async throws -> (
            clock: WaitingClock, engine: SyncEngine, followUp: EstimationFollowUp
        ) {
            let clock = WaitingClock()
            let store = try SyncBoxMock.ok()
            let engine = SyncEngine.fixture(
                store: store,
                transport: .sync(
                    pullPages: (1..<estimatedPull).map {
                        EstimationFollowUpTests.statusPage(
                            #"estimating","retry":"retrying"#, sequence: $0)
                    } + [
                        EstimationFollowUpTests.statusPage(
                            #"failed","retry":"available"#, sequence: estimatedPull)
                    ]))
            _ = try await engine.sync()
            return (
                clock, engine,
                .whileOpen(startedAt: clock.now(), cache: store, now: clock.now, wait: clock.wait)
            )
        }

        @Test("1分でやめず、最後の失敗が届くまで取りに行くこと")
        func pollsUntilLastFailure() async throws {
            let (clock, engine, followUp) = try await Self.followUp(estimatedAtPull: 30)

            try await followUp.run { try await engine.sync() }

            #expect(clock.waits.count == 29)
        }

        @Test("やり直しが終わらなければ、送ってから3分でやめること")
        func stopsAfterThreeMinutes() async throws {
            let (clock, engine, followUp) = try await Self.followUp(estimatedAtPull: 100)

            try await followUp.run { try await engine.sync() }

            #expect(clock.waits.count == 60)
        }
    }

    @Suite("翌日に推定の食事だけがあるとき")
    struct DeferredOnly {
        let clock: WaitingClock
        let transport: ClientTransportMock
        let followUp: EstimationFollowUp

        init() async throws {
            clock = WaitingClock()
            let store = try SyncBoxMock.ok()
            transport = .sync(pullPages: [
                EstimationFollowUpTests.statusPage("deferred_to_next_day", sequence: 1)
            ])
            let engine = SyncEngine.fixture(store: store, transport: transport)
            _ = try await engine.sync()
            followUp = .whileOpen(
                startedAt: clock.now(), cache: store, now: clock.now, wait: clock.wait)
        }

        @Test("待たずに、取りに行かないこと")
        func doesNotPoll() async throws {
            try await followUp.run {
                Issue.record("取りに行った")
                return nil
            }

            #expect(clock.waits.isEmpty)
        }
    }

    @Suite("取りに行く途中で、回数の歯止めにかかったとき")
    struct RateLimited {
        let clock: WaitingClock
        let followUp: EstimationFollowUp

        init() async throws {
            clock = WaitingClock()
            let store = try SyncBoxMock.ok()
            let engine = SyncEngine.fixture(
                store: store,
                transport: .sync(pullPages: [
                    EstimationFollowUpTests.statusPage("estimating", sequence: 1)
                ]))
            _ = try await engine.sync()
            followUp = .whileOpen(
                startedAt: clock.now(), cache: store, now: clock.now, wait: clock.wait)
        }

        @Test("続けずにやめること")
        func stopsWhenSyncStopped() async throws {
            var syncCount = 0

            try await followUp.run {
                syncCount += 1
                return SyncResult(rejectedWrites: [], ending: .stopped(.rateLimited))
            }

            #expect(syncCount == 1)
        }
    }

    @Suite("閉じたあと、推定中のまま1分を過ぎてから推定できたとき")
    struct ClosedAndEstimatedAfterAMinute {
        let clock: WaitingClock
        let transport: ClientTransportMock
        let engine: SyncEngine
        let followUp: EstimationFollowUp

        init() async throws {
            clock = WaitingClock()
            let store = try SyncBoxMock.ok()
            transport = .sync(
                pullPages: (1...25).map {
                    EstimationFollowUpTests.statusPage("estimating", sequence: $0)
                } + [EstimationFollowUpTests.statusPage("estimated", sequence: 26)])
            engine = .fixture(store: store, transport: transport)
            _ = try await engine.sync()
            followUp = .whileClosed(
                cache: store, isSending: { false }, now: clock.now, wait: clock.wait)
        }

        @Test("1分でやめず、推定できるまで数秒おきに取りに行くこと")
        func pollsPastAMinute() async throws {
            try await followUp.run { try await engine.sync() }

            #expect(try transport.pullQueries.count == 26)
            #expect(clock.waits == Array(repeating: .seconds(3), count: 25))
        }
    }

    @Suite("閉じたとき、写真を送っているあいだで、推定中のものはまだ無いとき")
    struct ClosedWhileUploading {
        let clock: WaitingClock
        let followUp: EstimationFollowUp

        init() async throws {
            clock = WaitingClock()
            let store = try SyncBoxMock.ok()
            let uploadChecks = Tally()
            followUp = .whileClosed(
                cache: store,
                isSending: {
                    uploadChecks.add()
                    return uploadChecks.count <= 2
                }, now: clock.now, wait: clock.wait)
        }

        @Test("取りに行くものがあると答えること")
        func hasSomethingToFollow() async throws {
            #expect(try await followUp.hasAnythingToFollow())
        }

        @Test("送り終えるまで数秒おきに取りに行き、送り終えてからもう1回取りに行くこと")
        func pollsUntilUploaded() async throws {
            var syncCount = 0

            try await followUp.run {
                syncCount += 1
                return SyncResult(rejectedWrites: [], ending: .finished)
            }

            #expect(syncCount == 3)
            #expect(clock.waits == [.seconds(3), .seconds(3), .seconds(3)])
        }
    }
}
