import XCTest

@MainActor
final class ShowPickedPhotosLoadingUITests: XCTestCase {
    private var app = XCUIApplication()

    override func setUp() async throws {
        try await super.setUp()
        continueAfterFailure = false
        app = .launched(
            account: "signed-in", api: "meal-estimation", healthLatestKilograms: nil,
            pickedPhotos: UITestPickedPhotos(source: .solidColors(count: 3), loadingSeconds: 3),
            timeZone: "Asia/Tokyo")
        XCTAssertTrue(app.addMealButton.waitForExistence(timeout: 5))
    }

    func test_写真を読んでいるあいだ仮のカードを出し食事のカードが出たら外すこと() {
        XCTAssertTrue(app.chooseFromAddMealMenu("写真を選ぶ"))

        let loading = app.descendants(matching: .any)["picked-photos-loading"]
        XCTAssertTrue(loading.waitForExistence(timeout: 2))
        XCTAssertTrue(loading.label.contains("3枚"))
        XCTAssertFalse(app.buttons["meal-card"].exists)
        attachScreenshot(of: app, named: "写真を読んでいるあいだの仮のカード")

        XCTAssertTrue(app.buttons["meal-card"].waitForExistence(timeout: 10))
        XCTAssertTrue(loading.waitForNonExistence(timeout: 5))
        attachScreenshot(of: app, named: "仮のカードが食事のカードに替わったタイムライン")
    }
}
