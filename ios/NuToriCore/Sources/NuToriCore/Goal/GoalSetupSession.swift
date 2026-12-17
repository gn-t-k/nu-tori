import Foundation
public import Observation

@MainActor
@Observable
public final class GoalSetupSession {
    public init(
        today: @escaping () -> CalendarDay,
        start: @escaping (CalendarDay) async throws -> GoalSetupStart,
        makeFlow: @escaping (GoalSetupStart) -> GoalSetupFlow
    ) {
        self.today = today
        self.start = start
        self.makeFlow = makeFlow
    }

    public private(set) var flow: GoalSetupFlow?
    public private(set) var place: Place = .timeline

    public func open(from entry: GoalSetupObservation.Entry, on place: Place) async {
        guard !isOpening else { return }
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

    public func discard() {
        flow = nil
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
