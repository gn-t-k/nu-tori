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

    func test_サブスクリプションが切れているあいだは食事を追加の丸が押せずいつもの料理を選べないこと() {
        XCTAssertFalse(app.addMealButton.isEnabled)
        XCTAssertTrue(app.buttons["composer-weight"].isEnabled)
        attachScreenshot(of: app, named: "サブスクリプションが切れた入力欄")
        app.addMealButton.tap()
        XCTAssertFalse(app.buttons["いつもの料理を選ぶ"].waitForExistence(timeout: 2))
    }
}
