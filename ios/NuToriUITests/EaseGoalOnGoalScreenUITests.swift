import XCTest

@MainActor
final class EaseGoalOnGoalScreenUITests: XCTestCase {
    private var app = XCUIApplication()

    override func setUp() async throws {
        try await super.setUp()
        continueAfterFailure = false
        app = .launched(
            account: .signedIn, api: .weeklyReview, healthLatestKilograms: nil,
            now: .morningAfterNotice, timeZone: "Asia/Tokyo")
        let goalLink = app.buttons["goal-link"]
        XCTAssertTrue(goalLink.waitForExistence(timeout: 5))
        goalLink.tap()
        XCTAssertTrue(app.navigationBars["目標"].waitForExistence(timeout: 5))
    }

    func test_目標の画面で1週間休むと休み中になり終えると元の目標に戻ること() {
        let open = app.buttons["goal-ease-open"]
        XCTAssertTrue(open.waitForExistence(timeout: 5))
        attachScreenshot(of: app, named: "きついときの行がある目標の画面")
        open.tap()
        let decide = app.buttons["goal-ease-decide"]
        XCTAssertTrue(decide.waitForExistence(timeout: 5))
        XCTAssertTrue(app.navigationBars["きついとき"].exists)
        XCTAssertTrue(app.buttons["goal-ease-rest-7"].isSelected)
        attachScreenshot(of: app, named: "きついときの画面")

        decide.tap()
        XCTAssertTrue(app.navigationBars["目標"].waitForExistence(timeout: 5))
        let end = app.buttons["goal-rest-end"]
        XCTAssertTrue(end.waitForExistence(timeout: 5))
        XCTAssertEqual(app.staticTexts["goal-card-title"].label, "休みはあと 7 日")
        attachScreenshot(of: app, named: "休み中の目標の画面")

        app.tapBack(from: "目標")
        let goalLink = app.buttons["goal-link"]
        XCTAssertTrue(goalLink.waitForExistence(timeout: 5))
        attachScreenshot(of: app, named: "休み中のいつもの画面")

        goalLink.tap()
        XCTAssertTrue(end.waitForExistence(timeout: 5))
        end.tap()
        let confirm = app.buttons.matching(
            NSPredicate(format: "label == %@ AND identifier != %@", "休みを終える", "goal-rest-end")
        ).firstMatch
        XCTAssertTrue(confirm.waitForExistence(timeout: 5))
        attachScreenshot(of: app, named: "休みを終えるダイアログ")

        confirm.tap()
        XCTAssertTrue(app.buttons["goal-ease-open"].waitForExistence(timeout: 5))
        XCTAssertFalse(end.exists)
    }
}
