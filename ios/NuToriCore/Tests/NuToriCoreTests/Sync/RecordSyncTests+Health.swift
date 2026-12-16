import Foundation
import NuToriAPI
import NuToriCore
import NuToriTestSupport
import Testing

extension RecordSyncTests {
    @Suite("ヘルスケアが返事をしないときに、裏で更新するとき")
    struct BackgroundRefreshWhileHealthUnresponsive {
        @Test("ヘルスケアを待たずに同期すること", .timeLimit(.minutes(1)))
        func syncsWithoutWaitingForHealth() async throws {
            let clock = SteppingClock()
            let device = try RecordSyncDevice(
                clock: clock,
                server: .passing(
                    .init(records: [], startedOn: RecordSyncDevice.startedOn), clock: clock),
                goals: [try .maintaining()],
                importHealthChanges: {
                    try? await Task.sleep(for: .seconds(86_400))
                    return false
                })
            let refresh = Task { [recordSync = device.recordSync] in
                await recordSync.refreshInBackground()
            }

            await device.server.pullArrivals.reaches(1)
            refresh.cancel()
        }
    }
}
