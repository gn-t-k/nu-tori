import XCTest

@MainActor
final class ChooseDayFromDayListUITests: XCTestCase {
    private var app = XCUIApplication()

    override func setUp() async throws {
        try await super.setUp()
        continueAfterFailure = false
        app = .launched(
            account: .signedIn, api: .dayRing, healthLatestKilograms: nil,
            now: .morningBeforeNotice, timeZone: "Asia/Tokyo")
        XCTAssertTrue(app.staticText(containing: "72.4 kg").waitForExistence(timeout: 5))
    }

    func test_今日の残りの上に積まれた過去の日からまとめを開いてタイムラインのその日へ移ること() {
        XCTAssertFalse(app.shownDay.exists)
        let intake = app.buttons["today-intake"]
        let summaryHeight = intake.frame.height
        attachScreenshot(of: app, named: "1行の今日の残り")
        intake.tap()
        let row = app.buttons["day-row-2026-10-01"]
        XCTAssertTrue(waitUntilHittable(row))
        XCTAssertTrue(waitUntil(row, matches: "value CONTAINS %@", "体重 71.0 kg"))
        XCTAssertLessThanOrEqual(row.frame.maxY, intake.frame.minY)
        XCTAssertFalse(app.descendants(matching: .any)["day-list-average"].exists)
        XCTAssertGreaterThan(intake.frame.height, summaryHeight)
        attachScreenshot(of: app, named: "今日の残りの上に積まれた過去の日")

        row.tap()
        XCTAssertTrue(app.otherElements["day-summary"].waitForExistence(timeout: 5))
        XCTAssertTrue(
            waitUntil(
                app.buttons["day-summary-weight"], matches: "label CONTAINS %@", "71.0 kg"))
        attachScreenshot(of: app, named: "一覧で押した日のまとめ")

        app.buttons["タイムラインでこの日を見る"].tap()
        XCTAssertTrue(app.otherElements["day-summary"].waitForNonExistence(timeout: 5))
        XCTAssertFalse(row.exists)
        XCTAssertTrue(waitUntilHittable(app.otherElements["day-section-2026-10-01"]))
        XCTAssertTrue(waitUntil(app.shownDay, matches: "label == %@", "10月1日（木）"))
        attachScreenshot(of: app, named: "一覧で選んだ日へ移ったタイムライン")
    }

    func test_過去の日の一覧が外を押すか書く欄に移ると閉じること() {
        let intake = app.buttons["today-intake"]
        let dismiss = app.buttons["day-list-dismiss"]
        intake.tap()
        XCTAssertTrue(dismiss.waitForExistence(timeout: 5))
        dismiss.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.3)).tap()
        XCTAssertTrue(dismiss.waitForNonExistence(timeout: 5))

        intake.tap()
        XCTAssertTrue(dismiss.waitForExistence(timeout: 5))
        app.composerField.tap()
        XCTAssertTrue(dismiss.waitForNonExistence(timeout: 5))
        XCTAssertTrue(app.keyboards.firstMatch.waitForExistence(timeout: 5))
        attachScreenshot(of: app, named: "書く欄に移って過去の日の一覧が閉じたタイムライン")
    }
}
