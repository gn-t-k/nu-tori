import XCTest

@MainActor
final class EditPersonalNotesUITests: XCTestCase {
    private var app = XCUIApplication()

    override func setUp() async throws {
        try await super.setUp()
        continueAfterFailure = false
        app = .launched(account: "signed-in", healthLatestKilograms: nil, timeZone: nil)
        app.openAccountScreen()
        attachScreenshot(of: app, named: "覚えていることの行があるアカウントの画面")
        app.buttons["personal-notes-row"].tap()
        XCTAssertTrue(app.navigationBars["覚えていること"].waitForExistence(timeout: 5))
    }

    func test_覚えていることを足して書き換えて消せること() {
        attachScreenshot(of: app, named: "まだ何も無い覚えていること")
        app.buttons["personal-note-add"].tap()
        let body = app.descendants(matching: .any)["personal-note-body"]
        XCTAssertTrue(body.waitForExistence(timeout: 5))
        XCTAssertFalse(app.buttons["保存"].isEnabled)
        body.tap()
        body.typeText("えびは食べられない")
        attachScreenshot(of: app, named: "覚えていることを足す画面")
        app.buttons["保存"].tap()
        let shrimp = app.element("personal-note", containing: "えびは食べられない")
        XCTAssertTrue(shrimp.waitForExistence(timeout: 5))
        attachScreenshot(of: app, named: "1つ足した覚えていること")

        shrimp.tap()
        XCTAssertTrue(body.waitForExistence(timeout: 5))
        XCTAssertTrue(app.buttons["personal-note-delete"].exists)
        attachScreenshot(of: app, named: "覚えていることを書き換える画面")
        body.tap()
        body.typeText("し、かにも苦手")
        app.buttons["保存"].tap()
        let rewritten = app.element("personal-note", containing: "かにも苦手")
        XCTAssertTrue(rewritten.waitForExistence(timeout: 5))
        XCTAssertEqual(app.buttons.matching(identifier: "personal-note").count, 1)

        rewritten.swipeLeft()
        app.buttons["削除"].firstMatch.tap()
        XCTAssertTrue(rewritten.waitForNonExistence(timeout: 5))
    }

    func test_会話から覚えるのを止めると画面を開き直してもオフのままなこと() {
        let setting = app.switches["会話から覚える"]
        // 行の真ん中を押してもスイッチは動かないので、右端を押す
        setting.coordinate(withNormalizedOffset: CGVector(dx: 0.93, dy: 0.5)).tap()
        XCTAssertTrue(waitUntil(setting, matches: "value == %@", "0"))
        app.tapBack(from: "覚えていること")
        app.buttons["personal-notes-row"].tap()
        XCTAssertTrue(waitUntil(setting, matches: "value == %@", "0"))
        attachScreenshot(of: app, named: "会話から覚えるのを止めた覚えていること")
    }
}
