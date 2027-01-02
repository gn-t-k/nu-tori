public struct DishRow: Hashable, Sendable {
    public let quantity: String
    public let showsEstimateBadge: Bool
    public let kilocalories: String
    // 待っていない料理とまだ送れていない料理は nil（`DESIGN.md` の「文」の電波の決まり）
    public let note: Note?

    init(contents: DishContents) {
        let shown = contents.shownQuantity
        quantity = shown.map { NutritionText.quantity($0.value, unit: $0.unit) } ?? "—"
        showsEstimateBadge = shown?.source == .estimated
        switch contents.progress {
        case .settled:
            kilocalories = NutritionText.amount(contents.totals[.energyKcal], of: .energyKcal)
            note = nil
        case .addingIngredient(_, let wait):
            kilocalories =
                contents.ingredients.isEmpty
                ? "—" : NutritionText.amount(contents.totals[.energyKcal], of: .energyKcal)
            note = wait.note
        case .notSent:
            kilocalories = "—"
            note = nil
        case .estimating:
            kilocalories = "—"
            note = .estimating
        case .deferredToNextDay:
            kilocalories = "—"
            note = .deferredToNextDay
        case .awaitingSubscription:
            kilocalories = "—"
            note = .awaitingSubscription
        case .noDishes, .failed:
            kilocalories = NutritionText.amount(
                contents.ingredients.isEmpty ? .exactly(0) : contents.totals[.energyKcal],
                of: .energyKcal)
            note = .unestimable
        }
    }

    public enum Note: Hashable, Sendable {
        case estimating
        case deferredToNextDay
        case awaitingSubscription
        case unestimable

        public var text: String {
            switch self {
            case .estimating: "推定しています…"
            case .deferredToNextDay: "今日はもう推定できないため、明日推定します"
            case .awaitingSubscription: "サブスクリプションを始めると推定します"
            case .unestimable: "この名前からは材料を推定できませんでした"
            }
        }

        public var showsSpinner: Bool { self == .estimating }
    }
}
