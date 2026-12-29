import Foundation
import NuToriCore
import UserNotifications

final class ReminderTapReceiver: NSObject, UNUserNotificationCenterDelegate {
    init(
        onTap: @escaping (ReminderTap) -> Void,
        onTurnOff: @escaping (ReminderTopic) async -> Void
    ) {
        self.onTap = onTap
        self.onTurnOff = onTurnOff
        super.init()
    }

    // 通知を押してアプリが起動されたときにも受け取れるよう、起動の中で呼ぶ
    func startReceiving() {
        UserNotificationReminderCenter.registerCategories()
        UNUserNotificationCenter.current().delegate = self
    }

    // UIKit は完了の閉包の中で画面の控えを撮り直し、メインのスレッドの外で呼ぶと落とす。
    // async 版は終わったときにほかのスレッドで完了を呼ぶので、閉包の版にしてメインで呼ぶ
    nonisolated func userNotificationCenter(
        _ center: UNUserNotificationCenter,
        didReceive response: UNNotificationResponse,
        withCompletionHandler completionHandler: @escaping () -> Void
    ) {
        let received = Received(response)
        // SDK は閉包を Sendable と書いていないが、メインで呼ぶことを求めているので、メインへ渡してよい
        nonisolated(unsafe) let completionHandler = completionHandler
        Task { @MainActor in
            switch received {
            case .tap(let tap): onTap(tap)
            case .turnOff(let topic): await onTurnOff(topic)
            case nil: break
            }
            completionHandler()
        }
    }

    private let onTap: (ReminderTap) -> Void
    private let onTurnOff: (ReminderTopic) async -> Void

    private nonisolated enum Received: Sendable {
        case tap(ReminderTap)
        case turnOff(ReminderTopic)

        init?(_ response: UNNotificationResponse) {
            if let topic = UserNotificationReminderCenter.topicToTurnOff(
                actionIdentifier: response.actionIdentifier)
            {
                self = .turnOff(topic)
                return
            }
            guard let tap = UserNotificationReminderCenter.tap(on: response.notification.request)
            else { return nil }
            self = .tap(tap)
        }
    }
}
