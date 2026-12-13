import XCTest

@MainActor
final class DisableUsualDishesWhileSubscriptionExpiredUITests: XCTestCase {
    private var app = XCUIApplication()

    override func setUp() async throws {
        try await super.setUp()
        continueAfterFailure = false
        app = .launched(
            account: "signed-in", api: "usual-dishes-subscription-expired",
            healthLatestKilograms: nil, timeZone: "Asia/Tokyo")
        XCTAssertTrue(app.buttons["composer-subscription-chip"].waitForExistence(timeout: 10))
    }

    func test_サブスクリプションが切れているあいだはいつもの料理の丸が撮ると同じく押せないこと() {
        let usualDishes = app.buttons["composer-usual-dishes"]
        XCTAssertTrue(usualDishes.waitForExistence(timeout: 5))
        XCTAssertFalse(usualDishes.isEnabled)
        XCTAssertFalse(app.buttons["composer-capture"].isEnabled)
        attachScreenshot(of: app, named: "サブスクリプションが切れた入力欄")
    }
}
