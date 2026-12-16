import XCTest

@MainActor
final class KeepCirclesWhileWritingUITests: XCTestCase {
    private var app = XCUIApplication()

    override func setUp() async throws {
        try await super.setUp()
        continueAfterFailure = false
        app = .launched(
            account: "signed-in", api: "online", healthLatestKilograms: nil, timeZone: nil)
        XCTAssertTrue(app.buttons["composer-weight"].waitForExistence(timeout: 5))
    }

    func test_書いているあいだも食事を追加と体重を記録の丸が残ること() {
        app.composerField.tap()
        XCTAssertTrue(app.keyboards.firstMatch.waitForExistence(timeout: 5))
        XCTAssertTrue(app.buttons["composer-weight"].isHittable)
        XCTAssertTrue(app.addMealButton.isHittable)
        app.composerField.typeText("散歩した")
        XCTAssertTrue(app.buttons["composer-weight"].isHittable)
        XCTAssertTrue(app.addMealButton.isHittable)
        attachScreenshot(of: app, named: "書いているあいだの入力欄")
    }
}
