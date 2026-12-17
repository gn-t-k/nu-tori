import Foundation

public struct DailyGuideChangeNotice: Hashable, Sendable {
    public let review: WeeklyReview
    public let dailyGuide: DailyGuide
    public let changeKilocalories: Int
    public let reason: DailyGuideChangeReason

    public init(
        review: WeeklyReview, dailyGuide: DailyGuide, changeKilocalories: Int,
        reason: DailyGuideChangeReason
    ) {
        self.review = review
        self.dailyGuide = dailyGuide
        self.changeKilocalories = changeKilocalories
        self.reason = reason
    }

    public var changeText: String {
        GoalText.signedKilocalories(changeKilocalories)
    }

    public var reasonText: String {
        reason.text
    }
}
