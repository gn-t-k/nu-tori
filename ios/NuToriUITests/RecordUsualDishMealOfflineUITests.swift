import XCTest

@MainActor
final class RecordUsualDishMealOfflineUITests: XCTestCase {
    private var app = XCUIApplication()

    override func setUp() async throws {
        try await super.setUp()
        continueAfterFailure = false
        app = .launched(
            account: "signed-in", api: "usual-dishes-push-offline", healthLatestKilograms: nil,
            timeZone: "Asia/Tokyo")
        XCTAssertTrue(app.openUsualDishesSheet())
    }

    // プロテイン（120 kcal）とミックスナッツ（240 kcal）は、場面では別の食事にある
    func test_送れないあいだもいつもの料理から記録した食事のカードが出ること() {
        XCTAssertTrue(app.chooseUsualDish("プロテイン"))
        XCTAssertTrue(app.chooseUsualDish("ミックスナッツ"))
        let record = app.buttons["usual-dishes-record"]
        XCTAssertTrue(waitUntil(record, matches: "label == %@", "記録（2品）"))

        record.tap()
        XCTAssertTrue(app.navigationBars["いつもの料理"].waitForNonExistence(timeout: 5))
        let recorded = app.mealCard(containingAll: ["プロテイン", "ミックスナッツ", "360 kcal"])
        XCTAssertTrue(recorded.waitForExistence(timeout: 5))
        XCTAssertTrue(waitUntilHittable(recorded))
        attachScreenshot(of: app, named: "送れないあいだに記録した食事のカード")
    }
}
