import XCTest

@MainActor
final class HideUsualDishesWhileWritingUITests: XCTestCase {
    private var app = XCUIApplication()

    override func setUp() async throws {
        try await super.setUp()
        continueAfterFailure = false
        app = .launched(
            account: "signed-in", api: "usual-dishes", healthLatestKilograms: nil,
            timeZone: "Asia/Tokyo")
        XCTAssertTrue(app.buttons["composer-usual-dishes"].waitForExistence(timeout: 10))
    }

    func test_書いているあいだはいつもの料理の丸が体重の丸と一緒に隠れること() {
        app.composerField.tap()
        XCTAssertTrue(app.buttons["composer-usual-dishes"].waitForNonExistence(timeout: 5))
        XCTAssertFalse(app.buttons["composer-weight"].exists)
        app.composerField.typeText("散歩した")
        XCTAssertFalse(app.buttons["composer-usual-dishes"].exists)
        attachScreenshot(of: app, named: "書いているあいだの入力欄")
    }
}
