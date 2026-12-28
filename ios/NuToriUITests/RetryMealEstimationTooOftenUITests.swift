import XCTest

@MainActor
final class RetryMealEstimationTooOftenUITests: XCTestCase {
    private var app = XCUIApplication()

    override func setUp() async throws {
        try await super.setUp()
        continueAfterFailure = false
        app = .launched(
            account: "signed-in", api: "meal-estimation-retry-limited", healthLatestKilograms: nil,
            pickedPhotos: UITestPickedPhotos(source: .solidColors(count: 1)),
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

    func test_押しすぎで断られると時間をおくよう伝えてまたやり直せる形に戻ること() {
        let retry = app.buttons["meal-retry-estimation"]
        retry.tap()

        let line = app.staticTexts["rejected-meal-line"]
        XCTAssertTrue(line.waitForExistence(timeout: 10))
        XCTAssertEqual(line.label, "少し時間をおいてもう一度お試しください。")
        XCTAssertTrue(retry.isEnabled)
        attachScreenshot(of: app, named: "やり直しを断られた食事の画面")
    }
}
