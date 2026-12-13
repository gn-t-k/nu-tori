import XCTest

@MainActor
final class ShowUsualDishesAfterEstimationUITests: XCTestCase {
    private var app = XCUIApplication()

    override func setUp() async throws {
        try await super.setUp()
        continueAfterFailure = false
        app = .launched(
            account: "signed-in", api: "usual-dishes-learning", healthLatestKilograms: nil,
            pickedPhotos: UITestPickedPhotos(source: .solidColors(count: 1)),
            timeZone: "Asia/Tokyo")
        XCTAssertTrue(app.buttons["composer-photos"].waitForExistence(timeout: 5))
    }

    func test_料理を記録するまでいつもの料理の丸が出ず推定が届くと体重の丸の右に出ること() {
        XCTAssertFalse(app.buttons["composer-usual-dishes"].exists)
        attachScreenshot(of: app, named: "料理を記録する前の入力欄")

        app.buttons["composer-photos"].tap()
        XCTAssertTrue(
            waitUntil(app.buttons["meal-card"], matches: "label CONTAINS %@", "親子丼"))
        let usualDishes = app.buttons["composer-usual-dishes"]
        XCTAssertTrue(usualDishes.waitForExistence(timeout: 10))
        XCTAssertEqual(usualDishes.label, "いつもの料理")
        XCTAssertGreaterThan(usualDishes.frame.minX, app.buttons["composer-weight"].frame.maxX)
        XCTAssertFalse(
            app.buttons.matching(identifier: "preset-chip").matching(
                NSPredicate(format: "label == %@", "いつもの料理")
            ).firstMatch.exists)
        attachScreenshot(of: app, named: "推定が届いたあとの入力欄")
    }
}
