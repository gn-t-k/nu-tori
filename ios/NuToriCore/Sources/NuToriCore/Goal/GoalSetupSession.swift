import Foundation
public import Observation

@MainActor
@Observable
public final class GoalSetupSession {
    public init(
        today: @escaping () -> CalendarDay,
        start: @escaping (CalendarDay) async throws -> GoalSetupStart,
        makeFlow: @escaping (GoalSetupStart) -> GoalSetupFlow,
        ease: GoalEaseFlow
    ) {
        self.today = today
        self.start = start
        self.makeFlow = makeFlow
        self.ease = ease
    }

    public private(set) var flow: GoalSetupFlow?
    public let ease: GoalEaseFlow
    public private(set) var place: Place = .timeline

    public func open(from entry: GoalSetupObservation.Entry, on place: Place) async {
        guard !isOpening, !ease.isDeciding else { return }
        ease.close()
        self.place = place
        guard flow?.isOpen != true else { return }
        if flow == nil || flow?.decision == .decided {
            isOpening = true
            defer { isOpening = false }
            guard let start = try? await start(today()) else { return }
            flow = makeFlow(start)
        }
        flow?.open(from: entry)
    }

    public func openEase() async {
        guard !isOpening, flow?.decision != .deciding else { return }
        flow?.close()
        ease.close()
        await ease.open()
    }

    public func discard() {
        flow = nil
        ease.discard()
    }

    public enum Place: Sendable {
        case timeline
        case goalScreen
    }

    private let today: () -> CalendarDay
    private let start: (CalendarDay) async throws -> GoalSetupStart
    private let makeFlow: (GoalSetupStart) -> GoalSetupFlow
    private var isOpening = false
}
