import XCTest

@MainActor
final class DaySummaryFromTodayIntakeUITests: XCTestCase {
    private var app = XCUIApplication()
    private var started = StartedDay(identifier: "", label: "")

    override func setUp() async throws {
        try await super.setUp()
        continueAfterFailure = false
        started = try Self.startedDay()
        app = .launched(
            account: "signed-in", api: "day-ring", healthLatestKilograms: nil,
            now: Self.now, timeZone: Self.timeZoneIdentifier)
        XCTAssertTrue(app.staticText(containing: "72.4 kg").waitForExistence(timeout: 5))
    }

    func test_今日の残りを押すと日のまとめが開いてタイムラインのその日へ移ること() {
        app.buttons["today-intake"].tap()

        XCTAssertTrue(app.otherElements["day-summary"].waitForExistence(timeout: 5))
        let weightRow = app.buttons["day-summary-weight"]
        XCTAssertTrue(waitUntil(weightRow, matches: "label CONTAINS %@", "72.4 kg"))
        for _ in 0..<21 {
            app.buttons["前の日"].tap()
        }
        XCTAssertTrue(waitUntil(weightRow, matches: "label CONTAINS %@", "70.0 kg"))
        XCTAssertTrue(weightRow.label.contains("ほか1件"))
        XCTAssertFalse(app.buttons["前の日"].isEnabled)
        app.buttons["次の日"].tap()
        XCTAssertTrue(waitUntil(weightRow, matches: "label CONTAINS %@", "記録なし"))
        app.buttons["前の日"].tap()
        XCTAssertTrue(waitUntil(weightRow, matches: "label CONTAINS %@", "70.0 kg"))
        attachScreenshot(of: app, named: "使い始めた日のまとめ")

        app.buttons["タイムラインでこの日を見る"].tap()
        XCTAssertTrue(app.otherElements["day-summary"].waitForNonExistence(timeout: 5))
        XCTAssertTrue(
            app.descendants(matching: .any)["day-section-\(started.identifier)"].waitForExistence(
                timeout: 5))
        XCTAssertTrue(app.staticTexts[started.label].firstMatch.waitForExistence(timeout: 5))
        XCTAssertTrue(
            waitUntil(app.buttons["day-list-button"], matches: "label == %@", started.label))
        XCTAssertTrue(app.staticText(containing: "70.0 kg").isHittable)
        XCTAssertFalse(app.staticText(containing: "72.4 kg").isHittable)
        attachScreenshot(of: app, named: "タイムラインで使い始めた日を見た")
    }

    func test_日のまとめの体重の行から体重の画面とすべての記録へ潜れること() {
        app.buttons["today-intake"].tap()
        XCTAssertTrue(app.otherElements["day-summary"].waitForExistence(timeout: 5))

        app.buttons["day-summary-weight"].tap()
        XCTAssertTrue(app.otherElements["day-summary"].waitForNonExistence(timeout: 5))
        XCTAssertTrue(app.descendants(matching: .any)["weight-screen"].waitForExistence(timeout: 5))
        attachScreenshot(of: app, named: "日のまとめの体重の行から開いた体重の画面")
        let historyLink = app.buttons["weight-history-link"]
        XCTAssertTrue(app.scrollUntilExists(historyLink))
        attachScreenshot(of: app, named: "最近の記録の5日とすべての記録への行")

        historyLink.tap()
        let history = app.descendants(matching: .any)["weight-history-screen"]
        XCTAssertTrue(history.waitForExistence(timeout: 5))
        attachScreenshot(of: app, named: "すべての記録")
        let startedDayRow = history.descendants(matching: .any).matching(
            NSPredicate(format: "label CONTAINS %@", "70.0 kg")
        ).firstMatch
        XCTAssertTrue(app.scrollUntilExists(startedDayRow, maxSwipes: 8))
    }

    private struct StartedDay {
        let identifier: String
        let label: String
    }

    private static let now = UITestNow.morningBeforeNotice
    private static let timeZoneIdentifier = "Asia/Tokyo"

    private static func startedDay() throws -> StartedDay {
        var calendar = Calendar(identifier: .gregorian)
        let timeZone = try XCTUnwrap(TimeZone(identifier: timeZoneIdentifier))
        calendar.timeZone = timeZone
        let today = calendar.startOfDay(for: try now.date(in: timeZone))
        let date = try XCTUnwrap(calendar.date(byAdding: .day, value: -21, to: today))
        let symbols = ["日", "月", "火", "水", "木", "金", "土"]
        let parts = calendar.dateComponents([.year, .month, .day, .weekday], from: date)
        let year = try XCTUnwrap(parts.year)
        let month = try XCTUnwrap(parts.month)
        let day = try XCTUnwrap(parts.day)
        let weekday = try XCTUnwrap(parts.weekday)
        return StartedDay(
            identifier: String(format: "%04d-%02d-%02d", year, month, day),
            label: "\(month)月\(day)日（\(symbols[weekday - 1])）"
        )
    }
}
