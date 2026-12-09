#if DEBUG
    import Foundation
    import NuToriCore
    import Synchronization
    import UIKit

    extension DeviceClock {
        /// 止めると続けて送った文章が同じ時刻になり送った順に並ばないので、経過の 1/1000 だけ進める（#586）
        nonisolated static func frozen(
            atLaunchValue value: String, in timeZone: TimeZone,
            elapsed: @escaping @Sendable () -> TimeInterval
        ) -> DeviceClock? {
            let formatter = DateFormatter()
            formatter.calendar = Calendar(identifier: .gregorian)
            formatter.locale = Locale(identifier: "en_US_POSIX")
            formatter.timeZone = timeZone
            formatter.dateFormat = "yyyy-MM-dd'T'HH:mm"
            guard let instant = formatter.date(from: value) else { return nil }
            return DeviceClock(
                now: { instant.addingTimeInterval(elapsed() / 1000) }, timeZone: { timeZone })
        }

        nonisolated static func elapsedSinceCreated() -> @Sendable () -> TimeInterval {
            let start = ProcessInfo.processInfo.systemUptime
            return { ProcessInfo.processInfo.systemUptime - start }
        }

        func advancingDayOnReturn() -> DeviceClock {
            let returns = Mutex(Returns())
            let center = NotificationCenter.default
            // 起動のときにも前に出る知らせが来るので、裏に回ったあとの分だけ数える
            _ = center.addObserver(
                forName: UIApplication.didEnterBackgroundNotification, object: nil, queue: nil
            ) { _ in
                returns.withLock { $0.isInBackground = true }
            }
            _ = center.addObserver(
                forName: UIApplication.willEnterForegroundNotification, object: nil, queue: nil
            ) { _ in
                returns.withLock { state in
                    if state.isInBackground {
                        state.isInBackground = false
                        state.count += 1
                    }
                }
            }
            let now = self.now
            return DeviceClock(
                now: { now().addingTimeInterval(86400 * Double(returns.withLock { $0.count })) },
                timeZone: timeZone)
        }

        private struct Returns {
            var isInBackground = false
            var count = 0
        }
    }
#endif
