import NuToriCore

enum GoalSetupUnreachableText {
    static func stopped(_ place: GoalSetupPage.StopPlace) -> String {
        switch place {
        case .beforeMissingValues:
            "インターネットにつながると、続きに進めます。"
        case .beforeProposals:
            "インターネットにつながると、目標案を出せます。"
        }
    }

    static let customTargetWeight = "インターネットにつながると、1日の目安を出せます。"

    static let decision = "インターネットにつながると、目標を決められます。"
}
