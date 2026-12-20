import XCTest

@MainActor
final class ShowTodayWidgetOnHomeUITests: XCTestCase {
    private var app = XCUIApplication()
    private let springboard = XCUIApplication(bundleIdentifier: "com.apple.springboard")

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
        addSmallTodayWidget()
        let ring = springboard.otherElements["今日の1日の丸"]
        XCTAssertTrue(ring.waitForExistence(timeout: 10), springboard.debugDescription)
        XCTAssertTrue(ring.staticTexts["あと"].waitForExistence(timeout: 5), ring.debugDescription)
        attachScreenshot(of: springboard, named: "ホーム画面の小のウィジェット")
    }

    private func addSmallTodayWidget() {
        if springboard.staticTexts["体重 未記録"].exists { return }
        springboard.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.45))
            .press(forDuration: 1.2)
        let edit = springboard.buttons["編集"]
        if edit.waitForExistence(timeout: 3) {
            edit.tap()
        }
        let addWidget =
            springboard.buttons["ウィジェットを追加"].exists
            ? springboard.buttons["ウィジェットを追加"]
            : springboard.buttons["Add Widget"]
        XCTAssertTrue(addWidget.waitForExistence(timeout: 5), springboard.debugDescription)
        addWidget.tap()
        let search = springboard.searchFields.firstMatch
        if search.waitForExistence(timeout: 5) {
            search.tap()
            search.typeText("nu-tori")
        }
        let appCell = springboard.staticTexts["nu-tori"]
        XCTAssertTrue(appCell.waitForExistence(timeout: 5), springboard.debugDescription)
        appCell.tap()
        let preview = springboard.buttons["nu-tori, 今日の1日の丸"]
        XCTAssertTrue(preview.waitForExistence(timeout: 5), springboard.debugDescription)
        let add = springboard.buttons.matching(
            NSPredicate(format: "label CONTAINS %@", "ウィジェットを追加")
        ).firstMatch
        XCTAssertTrue(add.waitForExistence(timeout: 5), springboard.debugDescription)
        add.tap()
        if springboard.buttons["完了"].waitForExistence(timeout: 3) {
            springboard.buttons["完了"].tap()
        }
    }
}
