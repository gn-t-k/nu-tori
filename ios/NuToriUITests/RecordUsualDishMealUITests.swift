import XCTest

@MainActor
final class RecordUsualDishMealUITests: XCTestCase {
    private var app = XCUIApplication()

    override func setUp() async throws {
        try await super.setUp()
        continueAfterFailure = false
    }

    func test_いつもの料理を選んで記録すると写真のない食事のカードが一番下に出ること() {
        launch(api: "usual-dishes")

        recordProteinAndNuts()
        attachScreenshot(of: app, named: "いつもの料理から記録した食事のカード")
    }

    func test_送れないあいだもいつもの料理から記録した食事のカードが出ること() {
        launch(api: "usual-dishes-push-offline")

        recordProteinAndNuts()
        attachScreenshot(of: app, named: "送れないあいだに記録した食事のカード")
    }

    private func launch(api: String) {
        app = .launched(
            account: "signed-in", api: api, healthLatestKilograms: nil, timeZone: "Asia/Tokyo")
        XCTAssertTrue(app.buttons["composer-usual-dishes"].waitForExistence(timeout: 10))
    }

    // プロテイン（120 kcal）とミックスナッツ（240 kcal）は、場面では別の食事にある
    private func recordProteinAndNuts() {
        app.buttons["composer-usual-dishes"].tap()
        XCTAssertTrue(app.navigationBars["いつもの料理"].waitForExistence(timeout: 5))
        let record = app.buttons["usual-dishes-record"]
        XCTAssertFalse(record.isEnabled)
        XCTAssertFalse(app.keyboards.firstMatch.exists)
        attachScreenshot(of: app, named: "開いたいつもの料理のシート")

        let protein = app.usualDishRow("プロテイン")
        XCTAssertTrue(protein.waitForExistence(timeout: 5))
        protein.tap()
        let nuts = app.usualDishRow("ミックスナッツ")
        XCTAssertTrue(app.scrollUsualDishesUntilExists(nuts))
        nuts.tap()
        XCTAssertTrue(waitUntil(record, matches: "label == %@", "記録（2品）"))
        XCTAssertTrue(record.isEnabled)
        attachScreenshot(of: app, named: "2品を選んだシート")

        record.tap()
        XCTAssertTrue(app.navigationBars["いつもの料理"].waitForNonExistence(timeout: 5))
        let recorded = app.buttons.matching(identifier: "meal-card").matching(
            NSPredicate(
                format: "label CONTAINS %@ AND label CONTAINS %@ AND label CONTAINS %@",
                "プロテイン", "ミックスナッツ", "360 kcal")
        ).firstMatch
        XCTAssertTrue(recorded.waitForExistence(timeout: 5))
        XCTAssertTrue(waitUntilHittable(recorded))
        let lastCard = app.buttons.matching(identifier: "meal-card").allElementsBoundByIndex.last
        XCTAssertEqual(lastCard?.label, recorded.label)
    }
}
