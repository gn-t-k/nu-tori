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
        XCTAssertTrue(app.addMealButton.waitForExistence(timeout: 5))
    }

    func test_料理を記録するまで食事を追加のメニューにいつもの料理が無く推定が届くと写真を選ぶの下に出ること() {
        app.addMealButton.tap()
        let pickPhotos = app.buttons["写真を選ぶ"]
        XCTAssertTrue(pickPhotos.waitForExistence(timeout: 5))
        XCTAssertFalse(app.buttons["いつもの料理を選ぶ"].exists)
        attachScreenshot(of: app, named: "料理を記録する前の食事を追加のメニュー")

        pickPhotos.tap()
        XCTAssertTrue(
            waitUntil(app.buttons["meal-card"], matches: "label CONTAINS %@", "親子丼"))
        XCTAssertFalse(
            app.buttons.matching(identifier: "preset-chip").matching(
                NSPredicate(format: "label == %@", "いつもの料理")
            ).firstMatch.exists)
        app.addMealButton.tap()
        let usualDishes = app.buttons["いつもの料理を選ぶ"]
        XCTAssertTrue(usualDishes.waitForExistence(timeout: 10))
        let capture = app.buttons["写真を撮る"]
        XCTAssertLessThan(capture.frame.midY, pickPhotos.frame.midY)
        XCTAssertLessThan(pickPhotos.frame.midY, usualDishes.frame.midY)
        attachScreenshot(of: app, named: "推定が届いたあとの食事を追加のメニュー")
    }
}
