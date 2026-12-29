import XCTest

@MainActor
final class ShowPickedPhotosLoadingUITests: XCTestCase {
    private var app = XCUIApplication()

    override func setUp() async throws {
        try await super.setUp()
        continueAfterFailure = false
        app = .launched(
            account: .signedIn, api: .mealEstimation, healthLatestKilograms: nil,
            pickedPhotos: UITestLaunchValues.PickedPhotos(
                source: .solidColors(count: 3), loadingSeconds: 5),
            timeZone: "Asia/Tokyo")
        XCTAssertTrue(app.addMealButton.waitForExistence(timeout: 5))
    }

    func test_写真を読んでいるあいだ入力欄に枚数分の枠が出て送れず読み終えると写真が載ること() {
        XCTAssertTrue(app.chooseFromAddMealMenu("写真を選ぶ"))

        let loading = app.descendants(matching: .any)["composer-photos-loading"]
        XCTAssertTrue(loading.waitForExistence(timeout: 2))
        XCTAssertTrue(loading.label.contains("3枚"))
        XCTAssertFalse(app.buttons["composer-send"].isEnabled)
        attachScreenshot(of: app, named: "写真を読んでいるあいだの入力欄の枠")

        XCTAssertTrue(app.waitForPickedPhotos())
        XCTAssertFalse(loading.exists)
        XCTAssertEqual(app.composerPhotos.count, 3)
        XCTAssertTrue(app.buttons["composer-send"].isEnabled)
        XCTAssertFalse(app.buttons["meal-card"].exists)
        attachScreenshot(of: app, named: "読み終えて写真が載った入力欄")
    }
}
