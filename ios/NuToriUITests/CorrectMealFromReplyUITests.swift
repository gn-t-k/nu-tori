import XCTest

@MainActor
final class CorrectMealFromReplyUITests: XCTestCase {
    private var app = XCUIApplication()

    override func setUp() async throws {
        try await super.setUp()
        continueAfterFailure = false
        app = .launched(
            account: "signed-in", api: "meal-correction", healthLatestKilograms: nil,
            now: .morningBeforeNotice, timeZone: "Asia/Tokyo")
        XCTAssertTrue(app.composerField.waitForExistence(timeout: 5))
    }

    func test_半分残したと送り返事の下の直すを押すと料理の量が半分になること() {
        app.composerField.tap()
        app.composerField.typeText("カレー半分残しちゃった")
        app.buttons["composer-send"].tap()
        let apply = app.buttons["meal-correction-apply"]
        XCTAssertTrue(apply.waitForExistence(timeout: 30))
        XCTAssertTrue(
            app.element("meal-correction-line", containing: "カレーライスを1皿から0.5皿に直す").exists)
        XCTAssertTrue(waitUntilHittable(apply))
        attachScreenshot(of: app, named: "返事の下の直し方")

        apply.tap()
        XCTAssertTrue(
            app.element("meal-correction-applied", containing: "直しました")
                .waitForExistence(timeout: 5))
        XCTAssertTrue(apply.waitForNonExistence(timeout: 5))
        attachScreenshot(of: app, named: "返事から直したあと")

        let meal = app.buttons["reply-meal"]
        XCTAssertTrue(waitUntilHittable(meal))
        meal.tap()
        XCTAssertTrue(app.navigationBars["食事"].waitForExistence(timeout: 5))
        XCTAssertTrue(
            waitUntil(app.mealDish(named: "カレーライス"), matches: "label CONTAINS %@", "0.5皿"))
        attachScreenshot(of: app, named: "返事から直した食事の画面")
    }
}
