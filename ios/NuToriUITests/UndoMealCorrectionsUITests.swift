import XCTest

@MainActor
final class UndoMealCorrectionsUITests: XCTestCase {
    private var app = XCUIApplication()

    override func setUp() async throws {
        try await super.setUp()
        continueAfterFailure = false
        app = .launched(
            account: "signed-in", api: "meal-correction", healthLatestKilograms: nil,
            now: .morningBeforeNotice, timeZone: "Asia/Tokyo")
        XCTAssertTrue(app.composerField.waitForExistence(timeout: 5))
    }

    func test_半分残したと送ると返事と一緒に量が半分になり元に戻すを押すと戻ること() {
        app.composerField.tap()
        app.composerField.typeText("カレー半分残しちゃった")
        app.buttons["composer-send"].tap()
        let undo = app.buttons["meal-corrections-undo"]
        XCTAssertTrue(undo.waitForExistence(timeout: 30))
        XCTAssertTrue(
            app.element("meal-correction-line", containing: "カレーライスを1皿から0.5皿に直しました").exists)
        XCTAssertTrue(waitUntilHittable(undo))
        attachScreenshot(of: app, named: "返事と一緒に直った食事")
        assertCurryQuantity("0.5皿")

        XCTAssertTrue(waitUntilHittable(undo))
        undo.tap()
        XCTAssertTrue(
            app.element("meal-corrections-undone", containing: "元に戻しました")
                .waitForExistence(timeout: 5))
        XCTAssertTrue(undo.waitForNonExistence(timeout: 5))
        attachScreenshot(of: app, named: "返事の直しを元に戻したあと")
        assertCurryQuantity("1皿")
    }

    private func assertCurryQuantity(_ quantity: String) {
        let meal = app.buttons["reply-meal"]
        XCTAssertTrue(waitUntilHittable(meal))
        meal.tap()
        XCTAssertTrue(app.navigationBars["食事"].waitForExistence(timeout: 5))
        XCTAssertTrue(
            waitUntil(app.mealDish(named: "カレーライス"), matches: "label CONTAINS %@", quantity))
        app.tapBack(from: "食事")
    }
}
