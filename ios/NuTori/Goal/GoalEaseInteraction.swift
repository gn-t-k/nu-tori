import Foundation
import NuToriCore

struct GoalEaseInteraction {
    let stage: GoalEaseFlow.Stage
    let ending: GoalEaseFlow.Ending
    let open: () -> Void
    let close: () -> Void
    let select: (GoalEaseOffer.Choice.ID) -> Void
    let decide: () -> Void
    let reload: () -> Void
    let endRest: (_ restId: UUID) -> Void
}

extension GoalEaseInteraction {
    @MainActor
    init(_ session: GoalSetupSession) {
        let flow = session.ease
        self.init(
            stage: flow.stage, ending: flow.ending,
            open: { Task { await session.openEase() } },
            close: { flow.close() },
            select: { flow.select($0) },
            decide: { Task { await flow.decide() } },
            reload: { Task { await flow.reload() } },
            endRest: { restId in Task { await flow.endRest(id: restId) } })
    }
}

#if DEBUG
    extension GoalEaseInteraction {
        static func sample(
            _ stage: GoalEaseFlow.Stage = .closed, ending: GoalEaseFlow.Ending = .idle
        ) -> GoalEaseInteraction {
            GoalEaseInteraction(
                stage: stage, ending: ending, open: {}, close: {}, select: { _ in }, decide: {},
                reload: {}, endRest: { _ in })
        }
    }
#endif
