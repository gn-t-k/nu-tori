import XCTest

extension XCUIApplication {
    // いつもの料理のシートの行。行の読み上げは「名前、量 ・ kcal」
    @MainActor func usualDishRow(_ name: String) -> XCUIElement {
        buttons.matching(identifier: "usual-dish-row").matching(
            NSPredicate(format: "label BEGINSWITH %@", name)
        ).firstMatch
    }

    // シートの一覧を上へ送る。アプリ全体を送ると、シートの裏のタイムラインが動くことがある
    @MainActor func scrollUsualDishesUntilExists(_ row: XCUIElement) -> Bool {
        let list = otherElements["usual-dishes-sheet"].collectionViews.firstMatch
        for _ in 0..<8 where !row.exists {
            list.swipeUp()
        }
        return row.exists
    }
}
