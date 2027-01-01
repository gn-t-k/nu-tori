import Foundation
import NuToriAPI
import NuToriCore
import Testing

extension RecordSyncTests {
    @Suite("ウィジェットに今日の様子を渡すとき")
    struct TodayGlanceAfterSync {
        static let today = CalendarDay(year: 2026, month: 9, day: 22)

        @Test("同期を終えたら、取りに行った今日の体重を出す様子を渡すこと", .timeLimit(.minutes(1)))
        func publishesPulledRecords() async throws {
            let clock = SteppingClock()
            let weighed = SyncedWeightRecord(
                id: UUID(), weightKilograms: 72.6,
                measuredAt: try Date("2026-09-22T06:50:00+09:00", strategy: .iso8601),
                timeZone: try #require(TimeZone(identifier: "Asia/Tokyo")), version: 1,
                imported: nil)
            let device = try RecordSyncDevice(
                clock: clock,
                server: .passing(
                    .init(records: [.weightRecord(weighed)], startedOn: RecordSyncDevice.startedOn),
                    clock: clock),
                goals: [try .maintaining()])

            _ = try await device.recordSync.sync()

            #expect(device.todayGlances.latest?.glance(on: Self.today)?.hasWeightRecord == true)
        }

        @Test("電波が無くて送れなくても、記録した体重を出す様子を渡すこと", .timeLimit(.minutes(1)))
        func publishesWhenOffline() async throws {
            let clock = SteppingClock()
            let tokyo = try #require(TimeZone(identifier: "Asia/Tokyo"))
            let device = try RecordSyncDevice(
                clock: clock,
                server: .passing(
                    .init(records: [], startedOn: RecordSyncDevice.startedOn, connection: .offline),
                    clock: clock),
                goals: [try .maintaining()])

            _ = try await device.recordSync.perform(
                .saveWeight(
                    .create(
                        kilograms: 72.4,
                        instant: try Date("2026-09-22T06:55:00+09:00", strategy: .iso8601),
                        timeZone: tokyo)),
                in: tokyo)
            await device.todayGlances.publications.reaches(1)

            #expect(device.todayGlances.latest?.glance(on: Self.today)?.hasWeightRecord == true)
        }
    }
}
