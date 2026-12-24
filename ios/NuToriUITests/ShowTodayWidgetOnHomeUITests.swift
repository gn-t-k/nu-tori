import XCTest

@MainActor
final class ShowTodayWidgetOnHomeUITests: XCTestCase {
    private var app = XCUIApplication()
    private let springboard = XCUIApplication.springboard

    override func setUp() async throws {
        try await super.setUp()
        continueAfterFailure = false
        app = .launched(
            account: "signed-in", api: "weekly-review", healthLatestKilograms: nil,
            now: .at(Date()), timeZone: "Asia/Tokyo")
        XCTAssertTrue(app.buttons["composer-weight"].waitForExistence(timeout: 5))
    }

    func test_ホームに小のウィジェットを置くと今日の残りが出ること() {
        XCUIDevice.shared.press(.home)
        XCTAssertTrue(springboard.wait(for: .runningForeground, timeout: 5))
        let rings = springboard.descendants(matching: .any).matching(
            NSPredicate(format: "label == %@ AND value CONTAINS %@", "今日の1日の丸", "あと"))
        let ringCountFromEarlierTests = rings.count
        springboard.addTodayWidget(.small)
        XCTAssertTrue(
            waitUntil { rings.count > ringCountFromEarlierTests }, springboard.debugDescription)
        attachScreenshot(of: springboard, named: "ホーム画面の小のウィジェット")
    }
}
