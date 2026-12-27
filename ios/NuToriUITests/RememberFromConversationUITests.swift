import XCTest

@MainActor
final class RememberFromConversationUITests: XCTestCase {
    private var app = XCUIApplication()

    override func setUp() async throws {
        try await super.setUp()
        continueAfterFailure = false
        app = .launched(
            account: "signed-in", api: "personal-notes", healthLatestKilograms: nil,
            now: .morningBeforeNotice, timeZone: "Asia/Tokyo")
        XCTAssertTrue(app.composerField.waitForExistence(timeout: 5))
    }

    func test_会話から覚えたことが返事の下に出て消されたものを元に戻せること() {
        send("えびは食べられないけど夜なに食べよう")
        let remembered = app.element("personal-note-reading-remembered", containing: "えびは食べられない")
        XCTAssertTrue(remembered.waitForExistence(timeout: 30))
        XCTAssertTrue(waitUntilHittable(remembered))
        let introduction = app.descendants(matching: .any)
            .matching(identifier: "personal-note-reading-introduction")
        XCTAssertEqual(introduction.count, 1)
        attachScreenshot(of: app, named: "返事の下の覚えました")
        remembered.tap()
        XCTAssertTrue(
            app.element("personal-note", containing: "えびは食べられない").waitForExistence(timeout: 5))
        attachScreenshot(of: app, named: "返事の下から開いた覚えていること")
        app.navigationBars["覚えていること"].buttons["完了"].tap()

        send("えびを食べられるようになったよ")
        let undo = app.buttons["personal-note-reading-undo"]
        XCTAssertTrue(undo.waitForExistence(timeout: 30))
        XCTAssertTrue(waitUntilHittable(undo))
        XCTAssertTrue(remembered.waitForNonExistence(timeout: 5))
        XCTAssertEqual(introduction.count, 0)
        attachScreenshot(of: app, named: "返事の下の消しました")
        undo.tap()
        XCTAssertTrue(
            app.element("personal-note-reading-told", containing: "元に戻しました")
                .waitForExistence(timeout: 5))
    }

    func test_病名は聞いてから覚えること() {
        send("痛風と言われた")
        let remember = app.buttons["personal-note-reading-remember"]
        XCTAssertTrue(remember.waitForExistence(timeout: 30))
        XCTAssertTrue(waitUntilHittable(remember))
        attachScreenshot(of: app, named: "返事の下の覚えておきますか")
        remember.tap()
        XCTAssertTrue(
            app.element("personal-note-reading-remembered", containing: "痛風がある")
                .waitForExistence(timeout: 5))
    }

    func test_病名を覚えるかの問いを断れること() {
        send("痛風と言われた")
        let decline = app.buttons["personal-note-reading-decline"]
        XCTAssertTrue(decline.waitForExistence(timeout: 30))
        XCTAssertTrue(waitUntilHittable(decline))
        decline.tap()
        XCTAssertTrue(
            app.element("personal-note-reading-told", containing: "覚えません")
                .waitForExistence(timeout: 5))
        let open = app.buttons["personal-note-reading-open-notes"]
        XCTAssertTrue(waitUntilHittable(open))
        attachScreenshot(of: app, named: "覚えないと答えたあと")
        open.tap()
        XCTAssertTrue(app.navigationBars["覚えていること"].waitForExistence(timeout: 5))
        XCTAssertFalse(app.descendants(matching: .any)["personal-note"].exists)
    }

    private func send(_ text: String) {
        app.composerField.tap()
        app.composerField.typeText(text)
        app.buttons["composer-send"].tap()
    }
}
