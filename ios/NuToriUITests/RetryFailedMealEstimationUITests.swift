import XCTest

@MainActor
final class RetryFailedMealEstimationUITests: XCTestCase {
    private var app = XCUIApplication()

    override func setUp() async throws {
        try await super.setUp()
        continueAfterFailure = false
        app = .launched(
            account: .signedIn, api: .mealEstimationRetry, healthLatestKilograms: nil,
            pickedPhotos: UITestLaunchValues.PickedPhotos(source: .solidColors(count: 1)),
            now: .morningBeforeNotice,
            timeZone: "Asia/Tokyo")
        XCTAssertTrue(app.addMealButton.waitForExistence(timeout: 5))
        XCTAssertTrue(app.recordPickedPhotos())
        let card = app.buttons["meal-card"]
        XCTAssertTrue(card.waitForExistence(timeout: 10))
        XCTAssertTrue(waitUntil(card, matches: "label CONTAINS %@", "推定できませんでした"))
        card.tap()
        XCTAssertTrue(app.navigationBars["食事"].waitForExistence(timeout: 5))
        XCTAssertTrue(app.scrollUntilExists(app.buttons["meal-retry-estimation"]))
    }

    func test_推定をやり直すと推定し直していることを見せてから料理が出ること() {
        let retry = app.buttons["meal-retry-estimation"]
        attachScreenshot(of: app, named: "推定をやり直せる食事の画面")

        retry.tap()
        XCTAssertTrue(app.staticTexts["推定し直しています…"].waitForExistence(timeout: 5))
        XCTAssertFalse(retry.isEnabled)
        attachScreenshot(of: app, named: "推定し直しているあいだの食事の画面")
        app.tapBack(from: "食事")
        XCTAssertTrue(
            waitUntil(
                app.buttons["meal-card"], matches: "label CONTAINS %@", "推定し直しています…",
                timeout: 5))
        attachScreenshot(of: app, named: "推定し直しているあいだの食事のカード")

        XCTAssertTrue(
            waitUntil(app.buttons["meal-card"], matches: "label CONTAINS %@", "親子丼"))
        app.buttons["meal-card"].tap()
        XCTAssertTrue(app.mealDish(named: "親子丼").waitForExistence(timeout: 5))
        XCTAssertFalse(retry.exists)
        attachScreenshot(of: app, named: "やり直して推定できた食事の画面")
    }
}
