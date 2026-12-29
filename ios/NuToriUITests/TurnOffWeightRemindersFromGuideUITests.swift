import XCTest

@MainActor
final class TurnOffWeightRemindersFromGuideUITests: XCTestCase {
    private var app = XCUIApplication()

    override func setUp() async throws {
        try await super.setUp()
        continueAfterFailure = false
        app = .launched(
            account: "signed-in", healthLatestKilograms: nil, weightReminderNotified: true,
            timeZone: "Asia/Tokyo")
        XCTAssertTrue(
            app.staticText(containing: "この通知はアカウント画面でオフにできます").waitForExistence(timeout: 10))
    }

    func test_案内からアカウントの画面を開いてオフにすると案内が消えること() {
        attachScreenshot(of: app, named: "体重の通知の切り方の案内")
        app.buttons["weight-reminder-guide-open-account"].tap()
        let setting = app.switches["体重の通知"]
        XCTAssertTrue(app.otherElements["account-screen"].waitForExistence(timeout: 5))
        XCTAssertTrue(app.scrollUntilExists(setting))
        XCTAssertTrue(waitUntil(setting, matches: "value == %@", "1"))
        attachScreenshot(of: app, named: "体重の通知のスイッチがあるアカウントの画面")

        setting.tapSwitch()
        XCTAssertTrue(waitUntil(setting, matches: "value == %@", "0"))
        app.navigationBars["アカウント"].buttons["完了"].tap()

        XCTAssertTrue(
            app.buttons["weight-reminder-guide-open-account"].waitForNonExistence(timeout: 5))
        attachScreenshot(of: app, named: "体重の通知をオフにしたあとのタイムライン")
    }
}
