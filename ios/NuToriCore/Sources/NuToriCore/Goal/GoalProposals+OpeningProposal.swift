public import NuToriAPI

extension GoalProposals {
    public var openingProposal: OfferedProposal? {
        guard case .weightChange(let weightChange) = plan else { return nil }
        let offered = weightChange.offeredProposals
        return offered.first { $0.pace == .standard } ?? offered.first
    }

    var offersNothing: Bool {
        guard case .weightChange(let weightChange) = plan else { return false }
        return weightChange.offeredProposals.isEmpty
            || weightChange.acceptedTargetWeightRange == nil
    }
}
