import UIKit

@MainActor
final class BackgroundTime {
    static func keep(named name: String, while work: Task<Void, Never>) async {
        let time = BackgroundTime()
        time.id = UIApplication.shared.beginBackgroundTask(withName: name) {
            work.cancel()
            time.end()
        }
        await work.value
        time.end()
    }

    private var id = UIBackgroundTaskIdentifier.invalid

    // 時間が尽きたときと仕事が終わったときの両方から呼ばれるので、返すのは1回だけにする
    private func end() {
        guard id != .invalid else { return }
        UIApplication.shared.endBackgroundTask(id)
        id = .invalid
    }
}
