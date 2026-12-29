public import Foundation

public struct MissingMealQuestion: Hashable, Sendable {
    public let id: UUID
    public let slot: MealSlot
    public let askedDay: CalendarDay
    public let missingDayCount: Int
    public let answer: Answer?

    public init(
        id: UUID, slot: MealSlot, askedDay: CalendarDay, missingDayCount: Int, answer: Answer?
    ) {
        self.id = id
        self.slot = slot
        self.askedDay = askedDay
        self.missingDayCount = missingDayCount
        self.answer = answer
    }

    public enum Answer: String, Hashable, Sendable, Codable, CaseIterable {
        case skipped
        case forgotten

        public var label: String {
            switch self {
            case .skipped: "食べないことが多い"
            case .forgotten: "書き忘れが多い"
            }
        }
    }

    public var title: String {
        "\(slot.name)は、\(Answer.skipped.label)ですか？"
    }

    public var reasonText: String {
        "この2週間で、\(slot.name)の記録が無い日が\(missingDayCount)日ありました。答えに合わせて1日の目安を計算します。"
    }

    public var answeredTitle: String? {
        answer.map { "\(slot.name)：\($0.label)" }
    }

    public var answeredText: String? {
        switch answer {
        case .skipped: "\(slot.name)が無い日も、全部記録できた日として1日の目安を計算します。"
        case .forgotten: "\(slot.name)が無い日は、食べた量が分からない日として1日の目安を計算します。"
        case nil: nil
        }
    }

    public static func inMealOrder(_ questions: [MissingMealQuestion]) -> [MissingMealQuestion] {
        MealSlot.allCases.compactMap { slot in questions.first { $0.slot == slot } }
    }
}
