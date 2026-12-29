import XCTest

@MainActor
final class OpenWeightAboveMealPhotoUITests: XCTestCase {
    private var app = XCUIApplication()

    override func setUp() async throws {
        try await super.setUp()
        continueAfterFailure = false
        app = .launched(
            account: .signedIn, api: .mealEstimation, healthLatestKilograms: 72.6,
            pickedPhotos: UITestLaunchValues.PickedPhotos(source: .solidColors(count: 1)),
            timeZone: nil)
        XCTAssertTrue(app.addMealButton.waitForExistence(timeout: 5))
        app.recordWeightTwoTenthsLower()
        XCTAssertTrue(weightRow.waitForExistence(timeout: 5))
        XCTAssertTrue(app.recordPickedPhotos())
        XCTAssertTrue(app.buttons["meal-card"].waitForExistence(timeout: 10))
        attachScreenshot(of: app, named: "体重の行のすぐ下の食事カード")
    }

    func test_食事カードのすぐ上の体重の行を押すと体重の画面が開くこと() {
        weightRow.tap()

        XCTAssertTrue(app.navigationBars["体重"].waitForExistence(timeout: 5))
        XCTAssertFalse(app.navigationBars["食事"].exists)
        attachScreenshot(of: app, named: "食事カードの上の体重の行から開いた体重の画面")
    }

    private var weightRow: XCUIElement {
        app.buttons.matching(
            NSPredicate(format: "identifier == %@ AND label CONTAINS %@", "weight-row", "72.4 kg")
        ).firstMatch
    }
}
