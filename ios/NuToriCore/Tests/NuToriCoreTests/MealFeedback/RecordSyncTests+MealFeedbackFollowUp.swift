import Foundation
import NuToriAPI
import NuToriCore
import NuToriTestSupport
import Testing

extension RecordSyncTests {
    @Suite("食後のフィードバックを、サーバーが推定を終えたあとの取得で返すとき")
    struct MealFeedbackAfterEstimation {
        static let feedback = "たんぱく質がしっかりとれました。"

        @Test("撮った食事の推定が終わったあとも3秒おきに取りに行き、フィードバックを受け取ること")
        func followsCapturedMeal() async throws {
            let clock = SteppingClock()
            let device = try RecordSyncDevice(
                clock: clock,
                server: .passing(
                    .init(
                        records: [], startedOn: RecordSyncDevice.startedOn,
                        mealFeedback: Self.feedback),
                    clock: clock),
                goals: [try .maintaining()])
            _ = try await device.recordSync.perform(
                device.recordSync.mealPhotos.capturingLunch(), in: .gmt)
            for started in device.photoUploader.started {
                device.photoUploader.finish(started.upload)
            }
            await device.recordSync.followEstimationAfterSending()
            var syncs = device.reflection.finishedSyncs.count
            while device.store.cache.estimationStatuses.values.first != .estimated {
                syncs += 1
                await device.advance(by: .seconds(3), untilFinishedSyncs: syncs)
            }
            let feedbacksOnEstimated = device.store.cache.mealFeedbacks.count
            await device.advance(by: .seconds(3), untilFinishedSyncs: syncs + 1)

            #expect(feedbacksOnEstimated == 0)
            #expect(device.store.cache.mealFeedbacks.values.map(\.body) == [Self.feedback])
        }

        @Test("いつもの料理から記録した食事も、3秒おきに取りに行き、フィードバックを受け取ること")
        func followsUsualDishMeal() async throws {
            let clock = SteppingClock()
            let source = try UsualDishSource()
            let device = try RecordSyncDevice(
                clock: clock,
                server: .passing(
                    .init(
                        records: source.records, startedOn: RecordSyncDevice.startedOn,
                        mealFeedback: Self.feedback),
                    clock: clock),
                goals: [try .maintaining()])
            _ = try await device.recordSync.sync()
            _ = try await device.recordSync.perform(
                .recordUsualDishMeal(
                    try device.selectingAll(),
                    recordedAt: try Date("2026-09-22T07:00:00+09:00", strategy: .iso8601)),
                in: try #require(TimeZone(identifier: "Asia/Tokyo")))
            await device.reflection.finishedSyncs.reaches(2)
            let feedbacksAfterSending = device.store.cache.mealFeedbacks.count
            await device.advance(by: .seconds(3), untilFinishedSyncs: 3)

            #expect(feedbacksAfterSending == 0)
            #expect(device.store.cache.mealFeedbacks.values.map(\.body) == [Self.feedback])
            #expect(device.server.pullTimes == [.zero, .zero, .seconds(3)])
        }
    }
}
