import XCTest

@MainActor
final class KeepAddMealWhileWritingUITests: XCTestCase {
    private var app = XCUIApplication()

    override func setUp() async throws {
        try await super.setUp()
        continueAfterFailure = false
        app = .launched(
            account: "signed-in", api: "online", healthLatestKilograms: nil, timeZone: nil)
        XCTAssertTrue(app.buttons["composer-weight"].waitForExistence(timeout: 5))
    }

    func test_書いているあいだは体重の丸が隠れ食事を追加の丸は残ること() {
        app.composerField.tap()
        XCTAssertTrue(app.buttons["composer-weight"].waitForNonExistence(timeout: 5))
        XCTAssertTrue(app.addMealButton.isHittable)
        app.composerField.typeText("散歩した")
        XCTAssertFalse(app.buttons["composer-weight"].exists)
        XCTAssertTrue(app.addMealButton.isHittable)
        attachScreenshot(of: app, named: "書いているあいだの入力欄")
    }
}
