import XCTest

extension XCUIApplication {
    @MainActor var mealDeletionConfirm: XCUIElement {
        buttons.matching(
            NSPredicate(format: "label == %@ AND identifier != %@", "食事を削除", "meal-delete")
        ).firstMatch
    }

    @MainActor func mealDish(named name: String) -> XCUIElement {
        buttons.matching(
            NSPredicate(format: "identifier == %@ AND label CONTAINS %@", "meal-dish", name)
        ).firstMatch
    }
}
