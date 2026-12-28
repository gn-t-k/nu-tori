import XCTest

@MainActor
final class ChooseDayFromDayListUITests: XCTestCase {
    private var app = XCUIApplication()

    override func setUp() async throws {
        try await super.setUp()
        continueAfterFailure = false
        app = .launched(
            account: "signed-in", api: "day-ring", healthLatestKilograms: nil,
            now: .morningBeforeNotice, timeZone: "Asia/Tokyo")
        XCTAssertTrue(app.staticText(containing: "72.4 kg").waitForExistence(timeout: 5))
    }

    func test_日付から開いた過去の日の一覧で選んだ日へタイムラインが移ること() {
        let dayListButton = app.buttons["day-list-button"]
        dayListButton.tap()
        let row = app.buttons["day-row-2026-10-01"]
        XCTAssertTrue(row.waitForExistence(timeout: 5))
        XCTAssertTrue(waitUntil(row, matches: "value CONTAINS %@", "体重 71.0 kg"))
        XCTAssertFalse(row.isSelected)
        attachScreenshot(of: app, named: "日付から開いた過去の日の一覧")

        row.tap()
        XCTAssertTrue(row.waitForNonExistence(timeout: 5))
        XCTAssertTrue(waitUntilHittable(app.otherElements["day-section-2026-10-01"]))
        XCTAssertTrue(waitUntil(dayListButton, matches: "label == %@", "10月1日（木）"))
        attachScreenshot(of: app, named: "一覧で選んだ日へ移ったタイムライン")

        dayListButton.tap()
        XCTAssertTrue(row.waitForExistence(timeout: 5))
        XCTAssertTrue(row.isSelected)
        attachScreenshot(of: app, named: "見ている日を示した過去の日の一覧")
    }
}
