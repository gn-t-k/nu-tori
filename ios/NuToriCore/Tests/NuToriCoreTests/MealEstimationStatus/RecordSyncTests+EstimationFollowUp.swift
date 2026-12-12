import Foundation
import NuToriAPI
import NuToriCore
import NuToriTestSupport
import Testing

extension RecordSyncTests {
    @Suite("開き直して取りに行った時点で、サーバーがまだ推定中のとき")
    struct OpenedWhileEstimating {
        let device: RecordSyncDevice
        let mealId: UUID

        init() async throws {
            let clock = SteppingClock()
            let mealId = UUID()
            self.mealId = mealId
            device = try RecordSyncDevice(
                clock: clock,
                server: .passing(
                    .init(
                        records: [
                            .meal(
                                SyncedMeal(
                                    id: mealId,
                                    eatenAt: Date(timeIntervalSince1970: 1_790_046_600),
                                    eatenUtcOffsetSeconds: 32_400,
                                    sentAt: Date(timeIntervalSince1970: 1_790_046_660),
                                    sentTimeZone: try #require(
                                        TimeZone(identifier: "Asia/Tokyo")),
                                    entryMethod: .captured, photoIds: [UUID()])),
                            .mealEstimationStatus(.init(mealId: mealId, status: .estimating)),
                        ],
                        startedOn: RecordSyncDevice.startedOn),
                    clock: clock),
                goals: [try .maintaining()])
            _ = try await device.recordSync.sync()
        }

        @Test("開いたまま3秒おきに取りに行き、推定できたに変えること", .timeLimit(.minutes(1)))
        func followsUntilEstimated() async throws {
            let statusOnOpening = try await device.store.mealEstimationStatuses()[mealId]

            await device.recordSync.followEstimationAfterOpening()
            await device.advance(by: .seconds(3), untilFinishedSyncs: 2)

            #expect(statusOnOpening == .estimating)
            #expect(try await device.store.mealEstimationStatuses()[mealId] == .estimated)
            #expect(device.server.pullTimes == [.zero, .seconds(3)])
        }

        @Test("閉じたときは、取りに行くものがあるとして、推定できるまで取りに行くこと", .timeLimit(.minutes(1)))
        func followsWhileClosed() async throws {
            let following = try #require(await device.recordSync.followEstimationWhileClosed())
            await device.advance(by: .seconds(3), untilFinishedSyncs: 2)
            await following.value

            #expect(try await device.store.mealEstimationStatuses()[mealId] == .estimated)
            #expect(device.server.pullTimes == [.zero, .seconds(3)])
        }
    }

    @Suite("閉じたとき、推定中のものも送っている写真も無いとき")
    struct ClosedWithNothingToFollow {
        let device: RecordSyncDevice

        init() async throws {
            let clock = SteppingClock()
            device = try RecordSyncDevice(
                clock: clock,
                server: .passing(
                    .init(records: [], startedOn: RecordSyncDevice.startedOn), clock: clock),
                goals: [try .maintaining()])
            _ = try await device.recordSync.sync()
        }

        @Test("裏で取りに行かないこと")
        func doesNotFollow() async {
            #expect(await device.recordSync.followEstimationWhileClosed() == nil)
        }
    }
}
