import Foundation
import NuToriCore
import SwiftData

@Model
nonisolated final class CachedExpenditureEstimate {
    @Attribute(.unique) var estimateId: UUID
    var effectiveDay: String
    var expenditureKilocalories: Int
    var estimatedAt: Date
    var initialSource: String?

    init(_ estimate: ExpenditureEstimate) {
        estimateId = estimate.id
        effectiveDay = ""
        expenditureKilocalories = 0
        estimatedAt = .distantPast
        apply(estimate)
    }

    func apply(_ estimate: ExpenditureEstimate) {
        effectiveDay = estimate.effectiveDay.yearMonthDay
        expenditureKilocalories = estimate.expenditureKilocalories
        estimatedAt = estimate.estimatedAt
        initialSource = estimate.initialSource.map(Self.stored)
    }

    func expenditureEstimate() -> ExpenditureEstimate? {
        guard let effectiveDay = CalendarDay(yearMonthDay: effectiveDay) else { return nil }
        let source: ExpenditureEstimate.InitialSource?
        switch initialSource {
        case nil: source = nil
        case "back_calculated": source = .backCalculated
        case "formula": source = .formula
        // swiftlint:disable:next no_default_in_switch - 置き場の文字列は、知らない値を読めないとみなす
        default: return nil
        }
        return ExpenditureEstimate(
            id: estimateId, effectiveDay: effectiveDay,
            expenditureKilocalories: expenditureKilocalories, estimatedAt: estimatedAt,
            initialSource: source)
    }

    private static func stored(_ source: ExpenditureEstimate.InitialSource) -> String {
        switch source {
        case .backCalculated: "back_calculated"
        case .formula: "formula"
        }
    }
}
