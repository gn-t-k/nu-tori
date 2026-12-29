public import Foundation

public actor RecordReminderWatch {
    public init(
        cache: any SyncBox & RecordCacheReading,
        center: any RecordReminderCenter,
        history: any ReminderHistoryStore,
        timeZone: @escaping @Sendable () -> TimeZone,
        now: @escaping @Sendable () -> Date,
        errorReporting: any ErrorReportingSession
    ) {
        self.cache = cache
        self.center = center
        self.history = history
        self.timeZone = timeZone
        self.now = now
        self.errorReporting = errorReporting
    }

    public enum Event: Sendable {
        case reminderTapped
        case noticeTimeReached
        case weightRecorded
        case syncStarting
        case synced
        case weightEntryOpening
        case clockChanged
        case healthImported
        case recordsEdited
    }

    @discardableResult
    public func refresh(after event: Event) async -> Bool {
        await inOrder { await $0.decideAndReschedule(event.noticeDecision) }
    }

    public func nextNoticeTime() async -> Date? {
        await inOrder { await $0.decidedNoticeTime }
    }

    @discardableResult
    public func noteAppOpened() async -> ReminderHistory {
        await inOrder { await $0.historyAfterOpening(at: $0.now()) }
    }

    public func removeAll() async {
        await inOrder { await $0.removeReminders() }
    }

    public func permission() async -> NotificationPermission {
        await center.permission()
    }

    @discardableResult
    public func requestPermissionIfNotYetRequested() async -> PermissionRequestOutcome {
        guard await center.permission() == .notYetRequested else { return .alreadyRequested }
        let granted: Bool
        do {
            granted = try await center.requestPermission()
        } catch {
            await errorReporting.report(error, as: .notificationPermissionRequest)
            granted = false
        }
        guard granted else { return .notGranted }
        _ = await inOrder { await $0.decideAndReschedule(.rescheduleOnly) }
        return .granted
    }

    public enum PermissionRequestOutcome: Sendable, Equatable {
        case granted
        case notGranted
        case alreadyRequested
    }

    private let cache: any SyncBox & RecordCacheReading
    private let center: any RecordReminderCenter
    private let history: any ReminderHistoryStore
    private let timeZone: @Sendable () -> TimeZone
    private let now: @Sendable () -> Date
    private let errorReporting: any ErrorReportingSession
    private var lastInOrder: Task<Void, Never>?
    private var decidedNoticeTime: Date?

    fileprivate enum NoticeDecision {
        case issueOrRespond
        case respondOnly
        case rescheduleOnly
    }

    private struct Materials {
        let hasCompletedInitialPull: Bool
        let weightRecords: [WeightRecord]
        let notices: [Notice]
        let usualWeighingTime: UsualWeighingTime?
        let meals: [Meal]
        let usualMealTimes: UsualMealTimes?
        let accountSettings: AccountSettings?
        let subscriptionStatus: SubscriptionStatus?
    }

    private func inOrder<T: Sendable>(
        _ work: @escaping @Sendable (RecordReminderWatch) async -> T
    ) async -> T {
        let previous = lastInOrder
        let task = Task {
            await previous?.value
            return await work(self)
        }
        lastInOrder = Task { _ = await task.value }
        return await task.value
    }

    private func decideAndReschedule(_ decision: NoticeDecision) async -> Bool {
        let materials: Materials
        do {
            materials = Materials(
                hasCompletedInitialPull: try await cache.syncState()?.hasCompletedInitialPull
                    ?? false,
                weightRecords: try await cache.weightRecords(),
                notices: try await cache.notices(),
                usualWeighingTime: try await cache.usualWeighingTime(),
                meals: try await cache.meals(),
                usualMealTimes: try await cache.usualMealTimes(),
                accountSettings: try await cache.accountSettings(),
                subscriptionStatus: try await cache.subscriptionStatus()
            )
        } catch {
            await errorReporting.report(error, as: .cacheRead)
            decidedNoticeTime = nil
            return false
        }
        let now = now()
        let timeZone = timeZone()
        let plan = MissedWeightRecordPlan(
            weightRecords: materials.weightRecords, notices: materials.notices,
            usualWeighingTime: materials.usualWeighingTime, now: now, timeZone: timeZone)
        let enqueued: Bool
        switch decision {
        case _ where !materials.hasCompletedInitialPull, .rescheduleOnly:
            enqueued = false
        case .issueOrRespond:
            enqueued = await enqueueNoticeWrites(
                responding: plan.noticesToRespond, issuing: plan.noticeToIssue, now: now,
                timeZone: timeZone)
        case .respondOnly:
            enqueued = await enqueueNoticeWrites(
                responding: plan.noticesToRespond, issuing: nil, now: now, timeZone: timeZone)
        }
        let permitted = await noteFiredReminders(by: now)
        let mealPlan = MealReminderPlan(
            meals: materials.meals, usualMealTimes: materials.usualMealTimes,
            settings: materials.accountSettings, subscriptionStatus: materials.subscriptionStatus,
            history: materials.hasCompletedInitialPull ? history.read() : .empty,
            now: now, timeZone: timeZone)
        await replaceReminders(
            with: plan, and: mealPlan,
            remindsWeight: materials.hasCompletedInitialPull
                && AccountSettings.remindsWeight(materials.accountSettings),
            permitted: permitted)
        decidedNoticeTime = plan.nextNoticeTime
        return enqueued
    }

    private func enqueueNoticeWrites(
        responding noticesToRespond: [Notice], issuing noticeToIssue: Notice?, now: Date,
        timeZone: TimeZone
    ) async -> Bool {
        let response = Notice.Response(respondedAt: now, timeZone: timeZone)
        var enqueued = false
        do {
            for notice in noticesToRespond {
                try await cache.apply(
                    NoticeSyncing().responding(
                        to: notice, with: response,
                        enqueuing: Pending(
                            enqueuedAt: now,
                            write: .respond(noticeId: notice.id, response: response))))
                enqueued = true
            }
            if let noticeToIssue {
                try await cache.apply(
                    NoticeSyncing().issuing(
                        noticeToIssue,
                        enqueuing: Pending(enqueuedAt: now, write: .create(noticeToIssue))))
                enqueued = true
            }
        } catch {
            await errorReporting.report(error, as: .cacheSave)
        }
        return enqueued
    }

    private func replaceReminders(
        with weightPlan: MissedWeightRecordPlan, and mealPlan: MealReminderPlan,
        remindsWeight: Bool, permitted: Bool
    ) async {
        await center.removeScheduled(ids: await center.scheduledIds())
        let delivered = await center.deliveredIds()
        let deliveredToRemove =
            weightPlan.deliveredIdsToRemove(from: delivered)
            + mealPlan.deliveredIdsToRemove(from: delivered)
        if !deliveredToRemove.isEmpty {
            await center.removeDelivered(ids: deliveredToRemove)
        }
        guard permitted else { return }
        let weightReminders = weightPlan.reminders.filter {
            remindsWeight && !mealPlan.daysCoveringWeight.contains($0.day)
        }
        let mealDates = await schedule(mealPlan.reminders)
        let weightDates = await schedule(weightReminders)
        updateHistory { $0.noteScheduled(mealsAt: mealDates, weightAt: weightDates) }
    }

    private func schedule(_ reminders: [RecordReminder]) async -> [Date] {
        var scheduled: [Date] = []
        for reminder in reminders {
            do {
                try await center.schedule(reminder)
                scheduled.append(reminder.fireDate)
            } catch {
                await errorReporting.report(error, as: .reminderSchedule)
                break
            }
        }
        return scheduled
    }

    private func historyAfterOpening(at now: Date) async -> ReminderHistory {
        await noteFiredReminders(by: now)
        updateHistory { $0.noteOpened(at: now) }
        return history.read()
    }

    @discardableResult
    private func noteFiredReminders(by now: Date) async -> Bool {
        let permitted = await center.permission() == .permitted
        updateHistory { history in
            if permitted {
                history.noteFired(by: now)
            } else {
                history.noteScheduled(mealsAt: [], weightAt: [])
            }
        }
        return permitted
    }

    private func updateHistory(_ change: (inout ReminderHistory) -> Void) {
        var updated = history.read()
        change(&updated)
        history.write(updated)
    }

    private func removeReminders() async {
        decidedNoticeTime = nil
        history.write(.empty)
        await center.removeScheduled(ids: await center.scheduledIds())
        await center.removeDelivered(ids: await center.deliveredIds())
    }
}

extension RecordReminderWatch.Event {
    fileprivate var noticeDecision: RecordReminderWatch.NoticeDecision {
        switch self {
        case .reminderTapped, .noticeTimeReached, .weightRecorded, .syncStarting, .synced:
            .issueOrRespond
        case .weightEntryOpening: .respondOnly
        case .clockChanged, .healthImported, .recordsEdited: .rescheduleOnly
        }
    }
}
