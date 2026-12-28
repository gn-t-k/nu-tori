import XCTest

@MainActor
final class OpenGoalFromDaySummaryAndWeightScreenUITests: XCTestCase {
    private var app = XCUIApplication()

    override func setUp() async throws {
        try await super.setUp()
        continueAfterFailure = false
        app = .launched(
            account: "signed-in", api: "goal-achieved", healthLatestKilograms: nil,
            now: .morningAfterNotice, timeZone: "Asia/Tokyo")
        XCTAssertTrue(app.buttons["goal-link"].waitForExistence(timeout: 5))
    }

    func test_日のまとめの目標の行から目標の画面を開き次の目標を選ぶで目標の設定を広げること() {
        openTodaySummary()
        let goalRow = app.buttons["day-summary-goal"]
        XCTAssertTrue(goalRow.exists)
        XCTAssertTrue(app.buttons["day-summary-next-goal"].exists)
        XCTAssertTrue(app.buttons["day-summary-weekly-review"].label.contains("10月5日〜11日（途中）"))
        attachScreenshot(of: app, named: "達成した日のまとめ")

        goalRow.tap()
        XCTAssertTrue(app.otherElements["day-summary"].waitForNonExistence(timeout: 5))
        XCTAssertTrue(app.navigationBars["目標"].waitForExistence(timeout: 5))
        attachScreenshot(of: app, named: "日のまとめから開いた目標の画面")

        app.tapBack(from: "目標")
        XCTAssertTrue(app.buttons["goal-link"].waitForExistence(timeout: 5))
        openTodaySummary()
        app.buttons["day-summary-next-goal"].tap()
        XCTAssertTrue(app.otherElements["day-summary"].waitForNonExistence(timeout: 5))
        XCTAssertTrue(
            app.descendants(matching: .any)["goal-setup-flow"].waitForExistence(timeout: 5))
        attachScreenshot(of: app, named: "日のまとめから広げた目標の設定")
    }

    func test_体重の画面の目標から目標の画面を開き戻ると体重の画面に戻ること() {
        let rows = app.buttons.matching(identifier: "weight-row")
        XCTAssertTrue(rows.firstMatch.waitForExistence(timeout: 5))
        rows.element(boundBy: rows.count - 1).tap()
        XCTAssertTrue(app.navigationBars["体重"].waitForExistence(timeout: 5))
        let goalLink = app.buttons["weight-goal-link"]
        XCTAssertTrue(app.scrollUntilExists(goalLink))
        attachScreenshot(of: app, named: "体重の画面の目標の行")

        goalLink.tap()
        XCTAssertTrue(app.navigationBars["目標"].waitForExistence(timeout: 5))
        let back = app.navigationBars["目標"].buttons["体重"]
        XCTAssertTrue(back.exists)
        attachScreenshot(of: app, named: "体重の画面から開いた目標の画面")

        back.tap()
        XCTAssertTrue(app.navigationBars["体重"].waitForExistence(timeout: 5))
    }

    func test_目標の画面の体重の記録から体重の画面を開き戻ると目標の画面に戻ること() {
        app.buttons["goal-link"].tap()
        XCTAssertTrue(app.navigationBars["目標"].waitForExistence(timeout: 5))
        let weightLink = app.buttons["goal-weight-record-link"]
        XCTAssertTrue(app.scrollUntilExists(weightLink))
        attachScreenshot(of: app, named: "目標の画面の体重の傾向のカード")

        weightLink.tap()
        XCTAssertTrue(app.navigationBars["体重"].waitForExistence(timeout: 5))
        XCTAssertTrue(app.staticText(containing: "10月5日").waitForExistence(timeout: 5))
        let back = app.navigationBars["体重"].buttons["目標"]
        XCTAssertTrue(back.exists)
        attachScreenshot(of: app, named: "目標の画面から開いた体重の画面")

        back.tap()
        XCTAssertTrue(app.navigationBars["目標"].waitForExistence(timeout: 5))
    }

    private func openTodaySummary() {
        let intake = app.buttons["today-intake"]
        XCTAssertTrue(intake.waitForExistence(timeout: 5))
        intake.tap()
        XCTAssertTrue(app.otherElements["day-summary"].waitForExistence(timeout: 5))
    }
}
