import Foundation
import NuToriAPI
import NuToriCore
import NuToriTestSupport
import Testing

extension RecordSyncTests {
    @Suite("同期を終えた時点で、サーバーがまだ推定中のとき")
    struct StillEstimatingAfterSync {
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
                                    entryMethod: .captured, photoIds: [UUID()],
                                    caption: nil)),
                            .mealEstimationStatus(.init(mealId: mealId, status: .estimating)),
                        ],
                        startedOn: RecordSyncDevice.startedOn),
                    clock: clock),
                goals: [try .maintaining()])
            _ = try await device.recordSync.sync()
        }

        @Test("開き直したら、開いたまま3秒おきに取りに行き、推定できたに変えること", .timeLimit(.minutes(1)))
        func followsUntilEstimated() async throws {
            let statusOnOpening = try await device.store.mealEstimationStatuses()[mealId]

            await device.recordSync.followEstimationAfterOpening()
            await device.advance(by: .seconds(3), untilFinishedSyncs: 2)

            #expect(statusOnOpening == .estimating)
            #expect(try await device.store.mealEstimationStatuses()[mealId] == .estimated)
            #expect(device.server.pullTimes == [.zero, .seconds(3)])
        }

        @Test("閉じたら、推定できるまで3秒おきに取りに行くこと", .timeLimit(.minutes(1)))
        func followsWhileClosed() async throws {
            let following = try #require(await device.recordSync.followEstimationWhileClosed())
            await device.advance(by: .seconds(3), untilFinishedSyncs: 2)
            await following.value

            #expect(try await device.store.mealEstimationStatuses()[mealId] == .estimated)
            #expect(device.server.pullTimes == [.zero, .seconds(3)])
        }
    }

    @Suite("サーバーがまだ推定中で、閉じて取りに行っているあいだ")
    struct FollowingWhileClosed {
        let device: RecordSyncDevice
        let following: Task<Void, Never>

        init() async throws {
            let still = try await StillEstimatingAfterSync()
            device = still.device
            following = try #require(await device.recordSync.followEstimationWhileClosed())
        }

        @Test("開き直したら、閉じたときの取りに行くのをやめること", .timeLimit(.minutes(1)))
        func stopsOnOpening() async {
            await device.recordSync.followEstimationAfterOpening()
            await following.value

            #expect(device.server.pullTimes == [.zero])
        }
    }

    @Suite("写真を送り終え、撮った食事を送る同期の途中で閉じたとき")
    struct ClosedWhileSendingMeal {
        let device: RecordSyncDevice

        init() async throws {
            let clock = SteppingClock()
            device = try RecordSyncDevice(
                clock: clock,
                server: .holdingPulls(
                    .init(records: [], startedOn: RecordSyncDevice.startedOn), clock: clock),
                goals: [try .maintaining()])
            _ = try await device.recordSync.perform(
                device.recordSync.mealPhotos.capturingLunch(), in: .gmt)
            for started in device.photoUploader.started {
                device.photoUploader.finish(started.upload)
            }
            await device.server.pullArrivals.reaches(1)
        }

        @Test("同期が終わってから、推定できるまで3秒おきに取りに行くこと", .timeLimit(.minutes(1)))
        func followsAfterSending() async throws {
            let statusesOnClosing = try await device.store.mealEstimationStatuses()

            let following = try #require(await device.recordSync.followEstimationWhileClosed())
            device.server.releasePulls()
            await device.reflection.finishedSyncs.reaches(1)
            await device.advance(by: .seconds(3), untilFinishedSyncs: 2)
            let statusesAfterThreeSeconds = try await device.store.mealEstimationStatuses()
            following.cancel()
            await following.value

            #expect(statusesOnClosing.isEmpty)
            #expect(Array(statusesAfterThreeSeconds.values) == [.estimated])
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
