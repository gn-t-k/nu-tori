import XCTest

@MainActor
final class TurnOffMealRemindersFromGuideUITests: XCTestCase {
    private var app = XCUIApplication()

    override func setUp() async throws {
        try await super.setUp()
        continueAfterFailure = false
        app = .launched(
            account: "signed-in", healthLatestKilograms: nil, mealReminderNotified: true,
            timeZone: "Asia/Tokyo")
        XCTAssertTrue(
            app.staticText(containing: "この通知はアカウント画面でオフにできます").waitForExistence(timeout: 10))
    }

    func test_案内からアカウントの画面を開いてオフにすると案内が消えること() {
        attachScreenshot(of: app, named: "食事の通知の切り方の案内")
        app.buttons["meals-reminder-guide-open-account"].tap()
        let setting = app.switches["食事の通知"]
        XCTAssertTrue(app.otherElements["account-screen"].waitForExistence(timeout: 5))
        XCTAssertTrue(app.scrollUntilExists(setting))
        XCTAssertTrue(waitUntil(setting, matches: "value == %@", "1"))
        attachScreenshot(of: app, named: "食事の通知のスイッチがあるアカウントの画面")

        setting.tapSwitch()
        XCTAssertTrue(waitUntil(setting, matches: "value == %@", "0"))
        app.navigationBars["アカウント"].buttons["完了"].tap()

        XCTAssertTrue(
            app.buttons["meals-reminder-guide-open-account"].waitForNonExistence(timeout: 5))
        attachScreenshot(of: app, named: "食事の通知をオフにしたあとのタイムライン")
    }
}
