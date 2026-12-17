public enum TextPreset: CaseIterable, Sendable {
    case mealFeedbackSoFar
    case nextMealAdvice

    public var title: String {
        switch self {
        case .mealFeedbackSoFar: "ここまでの食事のフィードバック"
        case .nextMealAdvice: "次の食事のアドバイス"
        }
    }

    public var text: String {
        switch self {
        case .mealFeedbackSoFar: "ここまでの食事のフィードバックをください。"
        case .nextMealAdvice: "次の食事のアドバイスをください。"
        }
    }
}
