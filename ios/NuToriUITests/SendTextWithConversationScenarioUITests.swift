import XCTest

@MainActor
final class SendTextWithConversationScenarioUITests: XCTestCase {
    private var app = XCUIApplication()

    override func setUp() async throws {
        try await super.setUp()
        continueAfterFailure = false
        app = .launched(
            account: "signed-in", api: "conversation", healthLatestKilograms: nil,
            now: .morningBeforeNotice, timeZone: "Asia/Tokyo")
        XCTAssertTrue(app.composerField.waitForExistence(timeout: 5))
    }

    func test_書いて送ると返事が届き食事の文章を会話として送り直し作れなかった文章を送り直せること() {
        app.buttons.matching(identifier: "preset-chip").element(boundBy: 0).tap()
        XCTAssertTrue(app.buttons["composer-send"].waitForExistence(timeout: 5))
        app.buttons["composer-send"].tap()
        XCTAssertTrue(element("reply-reading").waitForExistence(timeout: 10))
        XCTAssertTrue(app.element("sent-text-bubble", containing: "フィードバック").exists)
        attachScreenshot(of: app, named: "読んでいます")
        let feedback = app.element("reply", containing: "今日は朝ごはんから")
        XCTAssertTrue(feedback.waitForExistence(timeout: 30))
        XCTAssertTrue(element("reply-reading").waitForNonExistence(timeout: 5))
        attachScreenshot(of: app, named: "返事が届いた")

        send("昼は親子丼")
        let card = app.buttons["meal-card"]
        XCTAssertTrue(card.waitForExistence(timeout: 30))
        XCTAssertTrue(waitUntil(card, matches: "label CONTAINS %@", "親子丼"))
        XCTAssertTrue(app.element("sent-text-bubble", containing: "昼は親子丼").exists)
        XCTAssertEqual(app.buttons.matching(identifier: "resend-as-conversation").count, 1)
        attachScreenshot(of: app, named: "吹き出しにつないだ文章の食事")

        app.buttons["resend-as-conversation"].tap()
        XCTAssertTrue(card.waitForNonExistence(timeout: 5))
        XCTAssertTrue(app.element("sent-text-bubble", containing: "昼は親子丼").exists)
        XCTAssertTrue(app.element("reply", containing: "親子丼の話").waitForExistence(timeout: 30))
        attachScreenshot(of: app, named: "会話として送り直した返事")

        send("次の食事は？")
        let failed = app.element("reply-failed-line", containing: "返事を作れませんでした")
        XCTAssertTrue(failed.waitForExistence(timeout: 30))
        attachScreenshot(of: app, named: "作れなかった1行")
        app.buttons["reply-resend"].tap()
        XCTAssertTrue(failed.waitForNonExistence(timeout: 5))
        XCTAssertTrue(app.element("reply", containing: "野菜の多い定食").waitForExistence(timeout: 30))
        attachScreenshot(of: app, named: "送り直した返事")
    }

    private func send(_ text: String) {
        app.composerField.tap()
        app.composerField.typeText(text)
        app.buttons["composer-send"].tap()
    }

    private func element(_ identifier: String) -> XCUIElement {
        app.descendants(matching: .any).matching(identifier: identifier).firstMatch
    }
}
