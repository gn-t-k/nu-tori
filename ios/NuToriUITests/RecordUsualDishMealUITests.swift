import XCTest

@MainActor
final class RecordUsualDishMealUITests: XCTestCase {
    private var app = XCUIApplication()

    override func setUp() async throws {
        try await super.setUp()
        continueAfterFailure = false
        app = .launched(
            account: "signed-in", api: "usual-dishes", healthLatestKilograms: nil,
            timeZone: "Asia/Tokyo")
        XCTAssertTrue(app.openUsualDishesSheet())
    }

    // プロテイン（120 kcal）とミックスナッツ（240 kcal）は、場面では別の食事にある
    func test_いつもの料理を選んで記録すると写真のない食事のカードが一番下に出ること() {
        let record = app.buttons["usual-dishes-record"]
        XCTAssertFalse(record.isEnabled)
        XCTAssertFalse(app.keyboards.firstMatch.exists)
        attachScreenshot(of: app, named: "開いたいつもの料理のシート")

        XCTAssertTrue(app.chooseUsualDish("プロテイン"))
        XCTAssertTrue(app.chooseUsualDish("ミックスナッツ"))
        XCTAssertTrue(waitUntil(record, matches: "label == %@", "記録（2品）"))
        XCTAssertTrue(record.isEnabled)
        attachScreenshot(of: app, named: "2品を選んだシート")

        record.tap()
        XCTAssertTrue(app.navigationBars["いつもの料理"].waitForNonExistence(timeout: 5))
        let recorded = app.mealCard(containingAll: ["プロテイン", "ミックスナッツ", "360 kcal"])
        XCTAssertTrue(recorded.waitForExistence(timeout: 5))
        XCTAssertTrue(waitUntilHittable(recorded))
        let lastCard = app.buttons.matching(identifier: "meal-card").allElementsBoundByIndex.last
        XCTAssertEqual(lastCard?.label, recorded.label)
        attachScreenshot(of: app, named: "いつもの料理から記録した食事のカード")
    }
}
