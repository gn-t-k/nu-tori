public import Foundation

extension Timeline {
    public static func addsItemByUserAtEnd(from old: [Day], to new: [Day], now: Date) -> Bool {
        var tiedAt: Date?
        for item in new.reversed().lazy.flatMap({ $0.items.reversed() }) {
            let isAdded = !old.reversed().contains {
                $0.items.reversed().contains { $0.id == item.id }
            }
            guard let placedAt = item.placedAtByUser else {
                if isAdded { continue }
                return false
            }
            if isAdded {
                return (tiedAt == nil || tiedAt == placedAt)
                    && (0...justAddedWindow).contains(now.timeIntervalSince(placedAt))
            }
            if let tiedAt, tiedAt != placedAt {
                return false
            }
            tiedAt = placedAt
        }
        return false
    }

    private static let justAddedWindow: TimeInterval = 60
}

extension Timeline.Item {
    fileprivate var placedAtByUser: Date? {
        switch self {
        case .weightRecord(let record):
            switch record.inputSource {
            case .manual: record.instant
            case .imported: nil
            }
        case .meal(let card): card.meal.sentAt
        case .sentText(let bubble): bubble.sentText.sentAt
        case .rejectedWeightLine, .rejectedMealLine, .rejectedSentTextLine, .notice,
            .goalSetupNotice, .weeklyReviewCard, .dailyGuideChangeNotice, .goalNotice,
            .missingMealQuestion,
            .reply, .personalNoteReading, .mealFeedback, .subscriptionNotice, .reminderGuide,
            .appStoreRatingGuide:
            nil
        }
    }
}
