import XCTest

@MainActor
final class ChooseDayFromEatenSheetUITests: XCTestCase {
    private var app = XCUIApplication()

    override func setUp() async throws {
        try await super.setUp()
        continueAfterFailure = false
        app = .launched(
            account: .signedIn, api: .dayRing, healthLatestKilograms: nil,
            now: .morningBeforeNotice, timeZone: "Asia/Tokyo")
        XCTAssertTrue(app.staticText(containing: "72.4 kg").waitForExistence(timeout: 5))
    }

    func test_食べた量のシートから過去の日のまとめを開いてタイムラインのその日へ移ること() {
        XCTAssertFalse(app.shownDay.exists)
        attachScreenshot(of: app, named: "1行の今日の残り")
        XCTAssertTrue(app.openEatenSheet())
        XCTAssertTrue(app.descendants(matching: .any)["two-week-collecting"].exists)
        let row = app.buttons["day-row-2026-10-01"]
        XCTAssertTrue(app.scrollUntilExists(row))
        XCTAssertTrue(waitUntil(row, matches: "value CONTAINS %@", "体重 71.0 kg"))
        attachScreenshot(of: app, named: "記録の少ない人の食べた量のシート")

        row.tap()
        XCTAssertTrue(app.daySummary.waitForExistence(timeout: 5))
        XCTAssertTrue(
            waitUntil(
                app.buttons["day-summary-weight"], matches: "label CONTAINS %@", "71.0 kg"))
        attachScreenshot(of: app, named: "シートの一覧で押した日のまとめ")

        app.buttons["タイムラインでこの日を見る"].tap()
        XCTAssertTrue(app.daySummary.waitForNonExistence(timeout: 5))
        XCTAssertTrue(waitUntilHittable(app.otherElements["day-section-2026-10-01"]))
        XCTAssertTrue(waitUntil(app.shownDay, matches: "label == %@", "10月1日（木）"))
        attachScreenshot(of: app, named: "一覧で選んだ日へ移ったタイムライン")
    }

    func test_食べた量のシートが完了で閉じること() {
        XCTAssertTrue(app.openEatenSheet())
        let sheet = app.navigationBars["食べた量"]
        sheet.buttons["完了"].tap()
        XCTAssertTrue(sheet.waitForNonExistence(timeout: 5))
        XCTAssertTrue(waitUntilHittable(app.buttons["today-intake"]))
        attachScreenshot(of: app, named: "シートを閉じたタイムライン")
    }
}
