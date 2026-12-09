public import Foundation

public protocol MissedWeightRecordReminderCenter: Sendable {
    func permission() async -> NotificationPermission

    func requestPermission() async throws -> Bool

    func scheduledIds() async -> [UUID]

    func deliveredIds() async -> [UUID]

    func schedule(_ reminder: MissedWeightRecordReminder) async throws

    func removeScheduled(ids: [UUID]) async

    func removeDelivered(ids: [UUID]) async
}

public enum NotificationPermission: Sendable, Equatable {
    case permitted
    case notPermitted
    case notYetRequested
}
