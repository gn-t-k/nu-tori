import XCTest

@MainActor
final class ShowTodayWidgetMediumOnHomeUITests: XCTestCase {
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

    func test_ホームに中のウィジェットを置くと撮ると体重のボタンが出ること() {
        XCUIDevice.shared.press(.home)
        XCTAssertTrue(springboard.wait(for: .runningForeground, timeout: 5))
        addMediumTodayWidget()
        XCTAssertTrue(
            springboard.buttons["撮る"].waitForExistence(timeout: 10), springboard.debugDescription)
        XCTAssertTrue(springboard.buttons["体重"].waitForExistence(timeout: 5))
        attachScreenshot(of: springboard, named: "ホーム画面の中のウィジェット")
        springboard.buttons["体重"].tap()
        XCTAssertTrue(app.otherElements["weight-entry-sheet"].waitForExistence(timeout: 10))
        attachScreenshot(of: app, named: "中のウィジェットの体重から開いた入力")
    }

    private func addMediumTodayWidget() {
        if springboard.buttons["撮る"].exists { return }
        springboard.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.45))
            .press(forDuration: 1.2)
        let edit = springboard.buttons["編集"]
        if edit.waitForExistence(timeout: 3) {
            edit.tap()
        }
        let addWidget = springboard.buttons.matching(
            NSPredicate(format: "label CONTAINS %@", "ウィジェットを追加")
        ).firstMatch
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
        preview.swipeLeft()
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
