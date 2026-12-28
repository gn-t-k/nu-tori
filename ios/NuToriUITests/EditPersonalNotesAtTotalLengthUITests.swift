import XCTest

@MainActor
final class EditPersonalNotesAtTotalLengthUITests: XCTestCase {
    private var app = XCUIApplication()

    override func setUp() async throws {
        try await super.setUp()
        continueAfterFailure = false
        app = .launched(
            account: "signed-in", api: "personal-notes-at-total-length",
            healthLatestKilograms: nil, timeZone: nil)
        app.openAccountScreen()
        app.buttons["personal-notes-row"].tap()
        XCTAssertTrue(app.navigationBars["あなたについて覚えること"].waitForExistence(timeout: 5))
    }

    func test_全部で5000字あると長くする書き換えは保存できず短くすると保存できること() {
        let shrimp = app.element("personal-note", containing: "えびは食べられない。")
        XCTAssertTrue(shrimp.waitForExistence(timeout: 5))
        attachScreenshot(of: app, named: "長い覚えていることの一覧")
        shrimp.tap()
        let body = app.descendants(matching: .any)["personal-note-body"]
        XCTAssertTrue(body.waitForExistence(timeout: 5))
        let save = app.buttons["保存"]
        let reason = app.element("personal-note-exceeded-limit", containing: "5,000 字まで")
        XCTAssertTrue(save.isEnabled)
        XCTAssertFalse(reason.exists)

        body.tap()
        body.typeText("かに")
        XCTAssertTrue(reason.waitForExistence(timeout: 5))
        XCTAssertFalse(save.isEnabled)
        attachScreenshot(of: app, named: "全部の字数を超えて保存できない覚えていること")

        body.typeText(String(repeating: XCUIKeyboardKey.delete.rawValue, count: 4))
        XCTAssertTrue(reason.waitForNonExistence(timeout: 5))
        XCTAssertTrue(save.isEnabled)
        save.tap()
        XCTAssertTrue(shrimp.waitForNonExistence(timeout: 5))
    }
}
