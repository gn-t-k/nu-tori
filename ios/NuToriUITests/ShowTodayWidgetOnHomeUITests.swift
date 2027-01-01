import XCTest

@MainActor
final class ShowTodayWidgetOnHomeUITests: XCTestCase {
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

    func test_ホームに小のウィジェットを置くと今日の残りが出ること() {
        XCUIDevice.shared.press(.home)
        XCTAssertTrue(springboard.wait(for: .runningForeground, timeout: 5))
        let rings = springboard.descendants(matching: .any).matching(
            NSPredicate(format: "label == %@ AND value CONTAINS %@", "今日の残り", "あと 1,095 kcal"))
        let ringCountFromEarlierTests = rings.count
        springboard.addTodayWidget(.small)
        XCTAssertTrue(
            waitUntil { rings.count > ringCountFromEarlierTests }, springboard.debugDescription)
        attachScreenshot(of: springboard, named: "ホーム画面の小のウィジェット")
    }
}
