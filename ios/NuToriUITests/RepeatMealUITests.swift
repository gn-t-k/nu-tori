import XCTest

@MainActor
final class RepeatMealUITests: XCTestCase {
    private var app = XCUIApplication()

    override func setUp() async throws {
        try await super.setUp()
        continueAfterFailure = false
        app = .launched(
            account: "signed-in", api: "usual-dishes", healthLatestKilograms: nil,
            timeZone: "Asia/Tokyo")
        XCTAssertTrue(app.mealCard(containingAll: Self.newestMeal).waitForExistence(timeout: 10))
    }

    func test_過去の食事のカードを長押しして同じものを入力欄に載せて送ると同じ食事のカードが一番下に出ること() throws {
        let original = app.mealCard(containingAll: Self.newestMeal)
        XCTAssertTrue(waitUntilHittable(original))
        XCTAssertEqual(mealCards.count, 1)
        let originalLabel = original.label
        XCTAssertTrue(pressUntilMenuAppears(original))
        attachScreenshot(of: app, named: "過去の食事のカードの長押しのメニュー")

        repeatButton.tap()
        XCTAssertTrue(app.attachedUsualDish("トマト").waitForExistence(timeout: 5))
        XCTAssertTrue(
            waitUntil(
                app.buttons["today-intake"], matches: "label CONTAINS %@", "+1,450 kcal"))
        XCTAssertEqual(mealCards.count, 1)
        attachScreenshot(of: app, named: "過去の食事の料理を載せた入力欄")

        app.buttons["composer-send"].tap()
        XCTAssertTrue(waitUntil { self.mealCards.count == 2 })
        XCTAssertTrue(app.attachedUsualDish("トマト").waitForNonExistence(timeout: 5))
        let lastLabel = try XCTUnwrap(
            app.buttons.matching(identifier: "meal-card").allElementsBoundByIndex.last?.label)
        XCTAssertTrue(Self.newestMeal.allSatisfy(lastLabel.contains))
        XCTAssertNotEqual(lastLabel, originalLabel)
        attachScreenshot(of: app, named: "同じものを記録した食事のカード")
    }

    private static let newestMeal = ["トマト", "1,450 kcal"]

    private var mealCards: XCUIElementQuery {
        app.buttons.matching(identifier: "meal-card").matching(
            NSCompoundPredicate(
                andPredicateWithSubpredicates: Self.newestMeal.map {
                    NSPredicate(format: "label CONTAINS %@", $0)
                }))
    }

    private var repeatButton: XCUIElement {
        app.buttons["同じものを記録"]
    }

    private func pressUntilMenuAppears(_ element: XCUIElement) -> Bool {
        for attempt in 1...5 {
            element.press(forDuration: 1)
            if repeatButton.waitForExistence(timeout: 2) {
                return true
            }
            attachScreenshot(of: app, named: "長押しでメニューが出なかった画面（\(attempt) 回め）")
        }
        return false
    }
}
