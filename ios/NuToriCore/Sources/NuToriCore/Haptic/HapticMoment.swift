// 記録が変わらない操作は鳴らさない（DESIGN.md の「触覚」）
public enum HapticMoment: Sendable {
    case recordWritten
    case writeRejected
    case dayScrolled
    case mealEstimated
    case mealEstimationFailed
    case mealHadNoDishes
    case replyArrived
    case replyFailed
    case goalDecided

    public var feedback: HapticFeedback {
        switch self {
        case .recordWritten, .mealEstimated, .replyArrived, .goalDecided: .success
        case .writeRejected, .mealEstimationFailed, .replyFailed: .error
        case .mealHadNoDishes: .warning
        case .dayScrolled: .selection
        }
    }

    public init?(_ edit: UserEdit, outcome: UserEdit.Outcome) {
        guard case .written = outcome, edit.changesRecords else { return nil }
        self = .recordWritten
    }
}
