import XCTest

@MainActor
final class OpenWeeklyReviewAndGoalFromMondayTimelineUITests: XCTestCase {
    private var app = XCUIApplication()

    override func setUp() async throws {
        try await super.setUp()
        continueAfterFailure = false
        app = .launched(
            account: "signed-in", api: "weekly-review", healthLatestKilograms: nil,
            now: .morningAfterNotice, timeZone: "Asia/Tokyo")
        XCTAssertTrue(app.buttons["weekly-review-card"].waitForExistence(timeout: 5))
    }

    func test_振り返りのカードから週の振り返りを開き戻って左上から目標の画面を開くこと() {
        let card = app.buttons["weekly-review-card"]
        XCTAssertTrue(card.label.contains("9月28日〜10月4日"))
        let changeNotice = app.descendants(matching: .any)["daily-guide-change-notice"]
        XCTAssertTrue(changeNotice.waitForExistence(timeout: 5))
        attachScreenshot(of: app, named: "月曜のタイムライン")

        card.tap()
        XCTAssertTrue(app.navigationBars["週の振り返り"].waitForExistence(timeout: 5))
        XCTAssertTrue(app.staticText(containing: "9月28日〜10月4日").waitForExistence(timeout: 5))
        attachScreenshot(of: app, named: "週の振り返り")
        XCTAssertTrue(app.scrollUntilExists(app.staticText(containing: "C 炭水化物")))
        attachScreenshot(of: app, named: "週の振り返りの P・F・C の平均と目安")

        app.tapBack(from: "週の振り返り")
        let goalLink = app.buttons["goal-link"]
        XCTAssertTrue(goalLink.waitForExistence(timeout: 5))
        goalLink.tap()

        XCTAssertTrue(app.navigationBars["目標"].waitForExistence(timeout: 5))
        XCTAssertTrue(app.descendants(matching: .any)["goal-card"].exists)
        XCTAssertTrue(app.scrollUntilExists(app.descendants(matching: .any)["goal-energy-chart"]))
        XCTAssertTrue(app.scrollUntilExists(app.buttons["goal-weekly-review"]))
        attachScreenshot(of: app, named: "目標の画面")
    }

    func test_週の振り返りの体重の記録からその週の日曜の体重の画面を開くこと() {
        app.buttons["weekly-review-card"].tap()
        XCTAssertTrue(app.navigationBars["週の振り返り"].waitForExistence(timeout: 5))
        let weightLink = app.buttons["weekly-review-weight-record-link"]
        XCTAssertTrue(app.scrollUntilExists(weightLink))
        attachScreenshot(of: app, named: "週の振り返りの体重の節")

        weightLink.tap()
        XCTAssertTrue(app.navigationBars["体重"].waitForExistence(timeout: 5))
        XCTAssertTrue(app.staticText(containing: "10月4日").waitForExistence(timeout: 5))
        attachScreenshot(of: app, named: "週の振り返りから開いた体重の画面")

        app.tapBack(from: "体重")
        XCTAssertTrue(app.navigationBars["週の振り返り"].waitForExistence(timeout: 5))
    }
}
