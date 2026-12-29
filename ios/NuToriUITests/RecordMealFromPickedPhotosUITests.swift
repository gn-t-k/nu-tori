import XCTest

@MainActor
final class RecordMealFromPickedPhotosUITests: XCTestCase {
    private var app = XCUIApplication()

    override func setUp() async throws {
        try await super.setUp()
        continueAfterFailure = false
        app = .launched(
            account: .signedIn, api: .mealEstimation, healthLatestKilograms: nil,
            pickedPhotos: UITestLaunchValues.PickedPhotos(source: .solidColors(count: 1)),
            timeZone: "Asia/Tokyo"
        )
        XCTAssertTrue(app.addMealButton.waitForExistence(timeout: 5))
    }

    func test_選んで送った写真の食事が推定され食事の画面から消せること() {
        XCTAssertTrue(app.recordPickedPhotos())

        let card = app.buttons["meal-card"]
        XCTAssertTrue(card.waitForExistence(timeout: 10))
        XCTAssertTrue(element(containing: "親子丼").waitForExistence(timeout: 30))
        XCTAssertTrue(waitUntil(todayIntake, matches: "label CONTAINS %@", "食べた 464 kcal"))
        attachScreenshot(of: app, named: "推定された食事のカード")

        card.tap()
        XCTAssertTrue(app.navigationBars["食事"].waitForExistence(timeout: 5))
        let dish = app.buttons["meal-dish"]
        XCTAssertTrue(dish.waitForExistence(timeout: 5))
        XCTAssertTrue(dish.label.contains("親子丼"))
        XCTAssertFalse(element(containing: "鶏もも肉").exists)
        attachScreenshot(of: app, named: "食事の画面")
        dish.tap()
        XCTAssertTrue(app.navigationBars["親子丼"].waitForExistence(timeout: 5))
        app.tapBack(from: "親子丼")
        XCTAssertTrue(app.navigationBars["食事"].waitForExistence(timeout: 5))
        let delete = app.buttons["meal-delete"]
        XCTAssertTrue(app.scrollUntilExists(delete))
        XCTAssertTrue(app.buttons["nutrient-citation"].exists)
        attachScreenshot(of: app, named: "食事の画面の下")

        delete.tap()
        let confirm = app.mealDeletionConfirm
        XCTAssertTrue(confirm.waitForExistence(timeout: 5))
        attachScreenshot(of: app, named: "食事を削除する確かめ")
        confirm.tap()

        XCTAssertTrue(app.navigationBars["食事"].waitForNonExistence(timeout: 5))
        XCTAssertTrue(card.waitForNonExistence(timeout: 5))
        XCTAssertTrue(waitUntil(todayIntake, matches: "label CONTAINS %@", "食べた 0 kcal"))
        attachScreenshot(of: app, named: "食事を消したタイムライン")
    }

    private var todayIntake: XCUIElement {
        app.buttons["today-intake"]
    }

    private func element(containing text: String) -> XCUIElement {
        app.descendants(matching: .any).matching(NSPredicate(format: "label CONTAINS %@", text))
            .firstMatch
    }
}
