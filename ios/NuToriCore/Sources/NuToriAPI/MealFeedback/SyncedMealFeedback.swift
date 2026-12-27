public import Foundation

public struct SyncedMealFeedback: Sendable, Equatable {
    public let mealId: UUID
    public let body: String
    public let asksSetting: Bool

    public init(mealId: UUID, body: String, asksSetting: Bool) {
        self.mealId = mealId
        self.body = body
        self.asksSetting = asksSetting
    }
}
