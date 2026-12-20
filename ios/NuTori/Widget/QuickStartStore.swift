import Foundation
import NuToriCore

nonisolated enum QuickStartStore {
    static let changed = Notification.Name("quickStart")
    private static let key = "quickStart"

    static func put(_ start: QuickStart) {
        UserDefaults(suiteName: TodayGlance.appGroup)?.set(start.rawValue, forKey: key)
        NotificationCenter.default.post(name: changed, object: nil)
    }

    static func take() -> QuickStart? {
        let defaults = UserDefaults(suiteName: TodayGlance.appGroup)
        guard let raw = defaults?.string(forKey: key), let start = QuickStart(rawValue: raw) else {
            return nil
        }
        defaults?.removeObject(forKey: key)
        return start
    }
}
