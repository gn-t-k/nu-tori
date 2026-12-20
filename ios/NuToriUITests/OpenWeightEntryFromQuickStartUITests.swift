import XCTest

@MainActor
final class OpenWeightEntryFromQuickStartUITests: XCTestCase {
    private var app = XCUIApplication()

    override func setUp() async throws {
        try await super.setUp()
        continueAfterFailure = false
        app = .launched(
            account: "signed-in", api: "previous-day", healthLatestKilograms: nil, timeZone: nil)
    }

    func test_ウィジェットの体重のリンクで体重の入力が開くこと() throws {
        XCTAssertTrue(app.buttons["composer-weight"].waitForExistence(timeout: 5))
        app.open(try XCTUnwrap(URL(string: "nu-tori://weight-entry")))
        XCTAssertTrue(app.otherElements["weight-entry-sheet"].waitForExistence(timeout: 5))
        attachScreenshot(of: app, named: "ウィジェットの体重から開いた入力")
    }
}
