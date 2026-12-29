import Foundation
import NuToriCore
import Synchronization

final class RecordReminderCenterMock: RecordReminderCenter, Sendable {
    var scheduled: Set<UUID> {
        storage.withLock { $0.scheduled }
    }

    var scheduledMealCount: Int {
        storage.withLock { $0.scheduled.intersection($0.mealIds).count }
    }

    var delivered: Set<UUID> {
        storage.withLock { $0.delivered }
    }

    var permissionRequestCount: Int {
        storage.withLock { $0.permissionRequestCount }
    }

    static func ok(
        permission: NotificationPermission = .permitted,
        grantsPermission: Bool = true,
        scheduled: [UUID] = [],
        delivered: [UUID] = []
    ) -> RecordReminderCenterMock {
        RecordReminderCenterMock(
            permission: permission, permissionRequest: .answers(granted: grantsPermission),
            scheduleFailure: nil, scheduled: scheduled, delivered: delivered)
    }

    static func error(_ error: any Error) -> RecordReminderCenterMock {
        RecordReminderCenterMock(
            permission: .permitted, permissionRequest: .answers(granted: true),
            scheduleFailure: error,
            scheduled: [], delivered: [])
    }

    static func permissionRequestError(_ error: any Error) -> RecordReminderCenterMock {
        RecordReminderCenterMock(
            permission: .notYetRequested, permissionRequest: .fails(error), scheduleFailure: nil,
            scheduled: [], delivered: [])
    }

    func permission() async -> NotificationPermission {
        storage.withLock { $0.permission }
    }

    func requestPermission() async throws -> Bool {
        try storage.withLock {
            $0.permissionRequestCount += 1
            switch $0.permissionRequest {
            case .answers(let granted):
                $0.permission = granted ? .permitted : .notPermitted
                return granted
            case .fails(let error):
                throw error
            }
        }
    }

    func waitForPermissionRequest() async {
        while permissionRequestCount == 0 {
            await Task.yield()
        }
    }

    func scheduledIds() async -> [UUID] {
        storage.withLock { Array($0.scheduled) }
    }

    func deliveredIds() async -> [UUID] {
        storage.withLock { Array($0.delivered) }
    }

    func schedule(_ reminder: RecordReminder) async throws {
        try storage.withLock {
            if let failure = $0.scheduleFailure {
                throw failure
            }
            $0.scheduled.insert(reminder.id)
            if case .meal = reminder.kind {
                $0.mealIds.insert(reminder.id)
            }
        }
    }

    func removeScheduled(ids: [UUID]) async {
        storage.withLock { $0.scheduled.subtract(ids) }
    }

    func removeDelivered(ids: [UUID]) async {
        storage.withLock { $0.delivered.subtract(ids) }
    }

    private enum PermissionRequestOutcome {
        case answers(granted: Bool)
        case fails(any Error)
    }

    private struct Storage {
        var permission: NotificationPermission
        let permissionRequest: PermissionRequestOutcome
        let scheduleFailure: (any Error)?
        var scheduled: Set<UUID>
        var delivered: Set<UUID>
        var permissionRequestCount = 0
        var mealIds: Set<UUID> = []
    }

    private let storage: Mutex<Storage>

    private init(
        permission: NotificationPermission,
        permissionRequest: PermissionRequestOutcome,
        scheduleFailure: (any Error)?,
        scheduled: [UUID],
        delivered: [UUID]
    ) {
        storage = Mutex(
            Storage(
                permission: permission,
                permissionRequest: permissionRequest,
                scheduleFailure: scheduleFailure,
                scheduled: Set(scheduled),
                delivered: Set(delivered)
            ))
    }
}
