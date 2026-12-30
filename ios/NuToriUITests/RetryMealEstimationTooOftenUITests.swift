import XCTest

@MainActor
final class RetryMealEstimationTooOftenUITests: XCTestCase {
    private var app = XCUIApplication()

    override func setUp() async throws {
        try await super.setUp()
        continueAfterFailure = false
        app = .launched(
            account: .signedIn, api: .mealEstimationRetryLimited, healthLatestKilograms: nil,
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

    func test_やり直しすぎた食事では時間をおくよう伝えてボタンを押せなくすること() {
        XCTAssertEqual(
            app.staticTexts["meal-retry-estimation-wait"].label, "少し時間をおいてもう一度お試しください。")
        XCTAssertFalse(app.buttons["meal-retry-estimation"].isEnabled)
        attachScreenshot(of: app, named: "やり直しすぎた食事の画面")
    }
}
