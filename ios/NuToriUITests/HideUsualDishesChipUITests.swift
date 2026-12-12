import XCTest

@MainActor
final class HideUsualDishesChipUITests: XCTestCase {
    private var app = XCUIApplication()

    override func setUp() async throws {
        try await super.setUp()
        continueAfterFailure = false
    }

    func test_料理を記録するまでチップが出ず推定が届くと出ること() {
        app = .launched(
            account: "signed-in", api: "usual-dishes-learning", healthLatestKilograms: nil,
            pickedPhotos: UITestPickedPhotos(source: .solidColors(count: 1)),
            timeZone: "Asia/Tokyo")
        XCTAssertTrue(app.buttons["composer-photos"].waitForExistence(timeout: 5))
        XCTAssertTrue(app.buttons["preset-chip"].firstMatch.exists)
        XCTAssertFalse(app.buttons["composer-usual-dishes"].exists)
        attachScreenshot(of: app, named: "料理を記録する前の入力欄")

        app.buttons["composer-photos"].tap()
        XCTAssertTrue(
            waitUntil(app.buttons["meal-card"], matches: "label CONTAINS %@", "親子丼"))
        XCTAssertTrue(app.buttons["composer-usual-dishes"].waitForExistence(timeout: 10))
        attachScreenshot(of: app, named: "推定が届いたあとの入力欄")
    }

    func test_サブスクリプションが切れているあいだはチップが出ないこと() {
        app = .launched(
            account: "signed-in", api: "usual-dishes-subscription-expired",
            healthLatestKilograms: nil, timeZone: "Asia/Tokyo")
        XCTAssertTrue(app.buttons["composer-subscription-chip"].waitForExistence(timeout: 10))
        XCTAssertFalse(app.buttons["composer-usual-dishes"].exists)
        attachScreenshot(of: app, named: "サブスクリプションが切れた入力欄")
    }
}
