import XCTest

@MainActor
final class HideRepeatMealWhileSubscriptionExpiredUITests: XCTestCase {
    private var app = XCUIApplication()

    override func setUp() async throws {
        try await super.setUp()
        continueAfterFailure = false
        app = .launched(
            account: "signed-in", api: "usual-dishes-subscription-expired",
            healthLatestKilograms: nil, timeZone: "Asia/Tokyo")
        XCTAssertTrue(app.buttons["composer-subscription-chip"].waitForExistence(timeout: 10))
    }

    func test_サブスクリプションが切れているあいだは食事のカードを長押ししても同じものを記録が出ないこと() {
        let card = app.mealCard(containingAll: ["トマト"])
        XCTAssertTrue(card.waitForExistence(timeout: 5))
        XCTAssertTrue(waitUntilHittable(card))
        card.press(forDuration: 1)
        XCTAssertFalse(app.buttons["同じものを記録"].waitForExistence(timeout: 2))
        attachScreenshot(of: app, named: "サブスクリプションが切れているあいだに食事のカードを長押しした画面")
    }
}
