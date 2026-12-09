public struct GoalSetupPreview: Sendable, Equatable {
    public let canBackCalculate: Bool?
    public let canOfferLoseProposals: Bool?

    public init(canBackCalculate: Bool?, canOfferLoseProposals: Bool?) {
        self.canBackCalculate = canBackCalculate
        self.canOfferLoseProposals = canOfferLoseProposals
    }
}
