import XCTest

@MainActor
final class SignedInFetchingUITests: XCTestCase {
    private var app = XCUIApplication()

    override func setUp() async throws {
        try await super.setUp()
        continueAfterFailure = false
        app = .launched(account: "signed-in-fetching", healthLatestKilograms: nil, timeZone: nil)
    }

    func test_タイムラインの場所に読み込み中を出すこと() {
        XCTAssertTrue(app.staticTexts["記録を読み込んでいます…"].waitForExistence(timeout: 5))
        XCTAssertTrue(app.buttons["day-list-button"].exists)
        XCTAssertFalse(app.buttons["day-list-button"].isEnabled)
        XCTAssertFalse(app.buttons["today-intake"].exists)
        XCTAssertFalse(app.otherElements["signIn"].exists)
        attachScreenshot(of: app, named: "初回の取得のあいだのタイムライン")
    }
}
