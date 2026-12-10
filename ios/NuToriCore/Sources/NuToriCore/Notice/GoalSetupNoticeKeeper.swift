public import Foundation

public actor GoalSetupNoticeKeeper {
    public init(
        cache: any SyncBox & RecordCacheReading,
        timeZone: @escaping @Sendable () -> TimeZone,
        now: @escaping @Sendable () -> Date,
        errorReporting: any ErrorReportingSession
    ) {
        self.cache = cache
        self.timeZone = timeZone
        self.now = now
        self.errorReporting = errorReporting
    }

    public static let noticeId = Notice.id(of: .goalSetup)

    @discardableResult
    public func issueIfNoGoal() async -> Bool {
        await inOrder { await $0.issue() }
    }

    @discardableResult
    public func respondIfUnanswered() async -> Bool {
        await inOrder { await $0.respond() }
    }

    private let cache: any SyncBox & RecordCacheReading
    private let timeZone: @Sendable () -> TimeZone
    private let now: @Sendable () -> Date
    private let errorReporting: any ErrorReportingSession
    private var lastInOrder: Task<Void, Never>?

    private func inOrder(
        _ work: @escaping @Sendable (GoalSetupNoticeKeeper) async -> Bool
    ) async -> Bool {
        let previous = lastInOrder
        let task = Task {
            await previous?.value
            return await work(self)
        }
        lastInOrder = Task { _ = await task.value }
        return await task.value
    }

    private func issue() async -> Bool {
        do {
            guard try await cache.syncState()?.hasCompletedInitialPull ?? false,
                try await cache.goals().isEmpty,
                !(try await cache.notices().contains { $0.id == Self.noticeId })
            else { return false }
        } catch {
            await errorReporting.report(error, as: .cacheRead)
            return false
        }
        let now = now()
        let notice = Notice(
            id: Self.noticeId, kind: .goalSetup, issuedAt: now, timeZone: timeZone(),
            response: nil)
        do {
            try await cache.apply(
                NoticeSyncing().issuing(
                    notice, enqueuing: Pending(enqueuedAt: now, write: .create(notice))))
            return true
        } catch {
            await errorReporting.report(error, as: .cacheSave)
            return false
        }
    }

    private func respond() async -> Bool {
        let unanswered: Notice?
        do {
            unanswered = try await cache.notices().first {
                $0.id == Self.noticeId && $0.response == nil
            }
        } catch {
            await errorReporting.report(error, as: .cacheRead)
            return false
        }
        guard let unanswered else { return false }
        let now = now()
        let response = Notice.Response(respondedAt: now, timeZone: timeZone())
        do {
            try await cache.apply(
                NoticeSyncing().responding(
                    to: unanswered, with: response,
                    enqueuing: Pending(
                        enqueuedAt: now,
                        write: .respond(noticeId: unanswered.id, response: response))))
            return true
        } catch {
            await errorReporting.report(error, as: .cacheSave)
            return false
        }
    }
}
