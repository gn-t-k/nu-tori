import UIKit

// 閉じたあと、iOS に裏で少し動く時間をもらい、その仕事が終わるか時間が尽きたら返す
@MainActor
final class BackgroundTime {
    static func keep(while work: Task<Void, Never>) async {
        let time = BackgroundTime()
        time.id = UIApplication.shared.beginBackgroundTask(withName: "EstimationFollowUp") {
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
