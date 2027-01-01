import XCTest

@MainActor
final class ShowTodayWidgetMediumOnHomeUITests: XCTestCase {
    private var app = XCUIApplication()
    private let springboard = XCUIApplication.springboard

    override func setUp() async throws {
        try await super.setUp()
        continueAfterFailure = false
        app = .launched(
            account: .signedIn, api: .listingSampleOnClockDay, healthLatestKilograms: nil,
            now: .at(Date()), timeZone: "Asia/Tokyo")
        let intake = app.buttons["today-intake"]
        XCTAssertTrue(intake.waitForExistence(timeout: 10))
        XCTAssertTrue(waitUntil(intake, matches: "label CONTAINS %@", "あと 1,095 kcal"))
    }

    func test_ホームに中のウィジェットを置くと撮ると体重のボタンが出ること() {
        XCUIDevice.shared.press(.home)
        XCTAssertTrue(springboard.wait(for: .runningForeground, timeout: 5))
        springboard.addTodayWidget(.medium)
        XCTAssertTrue(
            springboard.buttons["撮る"].waitForExistence(timeout: 10), springboard.debugDescription)
        XCTAssertTrue(springboard.buttons["体重"].waitForExistence(timeout: 5))
        let remainder = springboard.descendants(matching: .any).matching(
            NSPredicate(
                format: "label == %@ AND value CONTAINS %@", "今日の残り", "あと 1,095 kcal")
        ).firstMatch
        XCTAssertTrue(remainder.waitForExistence(timeout: 10), springboard.debugDescription)
        attachScreenshot(of: springboard, named: "ホーム画面の中のウィジェット")
        springboard.buttons["体重"].tap()
        XCTAssertTrue(app.otherElements["weight-entry-sheet"].waitForExistence(timeout: 10))
        attachScreenshot(of: app, named: "中のウィジェットの体重から開いた入力")
    }
}
