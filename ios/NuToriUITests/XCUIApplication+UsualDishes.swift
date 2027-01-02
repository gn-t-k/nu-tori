import XCTest

extension XCUIApplication {
    // いつもの料理のシートの行。行の読み上げは「名前、量 ・ kcal」
    @MainActor func usualDishRow(_ name: String) -> XCUIElement {
        buttons.matching(identifier: "usual-dish-row").matching(
            NSPredicate(format: "label BEGINSWITH %@", name)
        ).firstMatch
    }

    @MainActor func openUsualDishesSheet() -> Bool {
        guard chooseFromAddMealMenu("いつもの料理を選ぶ") else { return false }
        return navigationBars["いつもの料理"].waitForExistence(timeout: 5)
    }

    @MainActor func chooseUsualDish(_ name: String) -> Bool {
        let row = usualDishRow(name)
        guard scrollUsualDishesUntilExists(row) else { return false }
        row.tap()
        return true
    }

    // シートの一覧を上へ送る。アプリ全体を送ると、シートの裏のタイムラインが動くことがある
    @MainActor func scrollUsualDishesUntilExists(_ row: XCUIElement) -> Bool {
        let list = collectionViews["usual-dishes-list"]
        for _ in 0..<8 where !row.exists {
            list.swipeUp()
        }
        return row.exists
    }

    @MainActor func usualDishSuggestion(_ name: String) -> XCUIElement {
        buttons.matching(identifier: "composer-usual-dish-suggestion").matching(
            NSPredicate(format: "label BEGINSWITH %@", name)
        ).firstMatch
    }

    @MainActor func attachedUsualDish(_ name: String) -> XCUIElement {
        staticTexts.matching(identifier: "composer-usual-dish").matching(
            NSPredicate(format: "label CONTAINS %@", name)
        ).firstMatch
    }

    @MainActor func mealCard(containingAll texts: [String]) -> XCUIElement {
        buttons.matching(identifier: "meal-card").matching(
            NSCompoundPredicate(
                andPredicateWithSubpredicates: texts.map {
                    NSPredicate(format: "label CONTAINS %@", $0)
                })
        ).firstMatch
    }

    @MainActor var lowestMealCard: XCUIElement? {
        buttons.matching(identifier: "meal-card").allElementsBoundByIndex
            .max { $0.frame.maxY < $1.frame.maxY }
    }
}
