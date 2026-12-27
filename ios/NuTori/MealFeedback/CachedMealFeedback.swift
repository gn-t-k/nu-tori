import Foundation
import NuToriCore
import SwiftData

@Model
nonisolated final class CachedMealFeedback {
    @Attribute(.unique) var mealId: UUID
    var body: String
    var asksSetting: Bool

    init(_ feedback: MealFeedback) {
        mealId = feedback.mealId
        body = ""
        asksSetting = false
        apply(feedback)
    }

    func apply(_ feedback: MealFeedback) {
        body = feedback.body
        asksSetting = feedback.asksSetting
    }

    func mealFeedback() -> MealFeedback {
        MealFeedback(mealId: mealId, body: body, asksSetting: asksSetting)
    }
}
