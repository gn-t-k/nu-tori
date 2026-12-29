import Foundation
import NuToriAPI
import NuToriCore
import NuToriTestSupport
import Testing

extension RootModelTests {
    @MainActor
    @Suite("昼の通知を予約したまま、取りに行く同期が終わらないとき")
    struct RemindersDuringSync {
        let center = RecordReminderCenterMock.ok()
        let probe: FakeSyncServerProbe
        let device: RootModelDevice
        let opening: Task<Void, Never>
        let lunch: UUID

        init() async throws {
            let probe = FakeSyncServerProbe.holdingPulls(
                .init(records: [], startedOn: "2026-09-22"), clock: SteppingClock())
            self.probe = probe
            let device = try RootModelDevice(reminderCenter: center, probe: probe) {
                $0.usualMealTimesCache.write(.lunchAtNoon)
            }
            self.device = device
            opening = Task { await device.model.open() }
            await probe.pullArrivals.reaches(1)
            lunch = try #require(
                try MealReminderPlanTests.plan(usualMealTimes: .lunchAtNoon).reminders.first?.id)
            try #require(center.scheduled.contains(lunch))
        }

        @Test("昼を記録したら、同期の終わりを待たずに昼の通知を外すこと")
        func cancelsWithoutWaiting() async throws {
            _ = await device.model.perform(try await device.mealPhotos.capturingLunch())

            #expect(!center.scheduled.contains(lunch))
            probe.releasePulls()
            await opening.value
        }

        @Test("サインアウトしたあとに同期が終わっても、通知を予約し直さないこと")
        func staysEmptyAfterSignOut() async throws {
            await device.model.signOut()

            probe.releasePulls()
            await opening.value

            #expect(center.scheduled.isEmpty)
        }
    }
}
