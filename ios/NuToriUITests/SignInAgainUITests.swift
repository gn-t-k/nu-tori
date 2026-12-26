import XCTest

@MainActor
final class SignInAgainUITests: XCTestCase {
    private var app = XCUIApplication()

    override func setUp() async throws {
        try await super.setUp()
        continueAfterFailure = false
        app = .launched(account: "sign-in-again", healthLatestKilograms: nil, timeZone: nil)
    }

    func test_サインインし直しの1行を出すこと() {
        XCTAssertTrue(
            app.staticTexts["もう一度サインインしてください。同じ Apple ID で続けると、記録はそのまま戻ります。"]
                .waitForExistence(timeout: 5))
        attachScreenshot(of: app, named: "サインインし直しの画面")
    }
}
