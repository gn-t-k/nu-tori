import XCTest

@MainActor
final class HideUsualDishesChipWhileSubscriptionExpiredUITests: XCTestCase {
    private var app = XCUIApplication()

    override func setUp() async throws {
        try await super.setUp()
        continueAfterFailure = false
        app = .launched(
            account: "signed-in", api: "usual-dishes-subscription-expired",
            healthLatestKilograms: nil, timeZone: "Asia/Tokyo")
        XCTAssertTrue(app.buttons["composer-subscription-chip"].waitForExistence(timeout: 10))
    }

    func test_サブスクリプションが切れているあいだはチップが出ないこと() {
        XCTAssertFalse(app.buttons["composer-usual-dishes"].exists)
        attachScreenshot(of: app, named: "サブスクリプションが切れた入力欄")
    }
}
