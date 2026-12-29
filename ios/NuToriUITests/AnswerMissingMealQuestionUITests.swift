import XCTest

@MainActor
final class AnswerMissingMealQuestionUITests: XCTestCase {
    private var app = XCUIApplication()

    override func setUp() async throws {
        try await super.setUp()
        continueAfterFailure = false
        app = .launched(
            account: "signed-in", api: "weekly-review-missing-meal", healthLatestKilograms: nil,
            now: .morningAfterNotice, timeZone: "Asia/Tokyo")
        XCTAssertTrue(
            app.element("missing-meal-question-title", containing: "お昼は、食べないことが多いですか？")
                .waitForExistence(timeout: 30))
    }

    func test_振り返りの下の質問に答え_あなたについて覚えることで変えると_カードの答えも変わること() {
        XCTAssertTrue(waitUntilHittable(choice("食べないことが多い")))
        attachScreenshot(of: app, named: "お昼を食べないことが多いかを聞くカード")

        choice("食べないことが多い").tap()
        assertAnswered("お昼：食べないことが多い")
        attachScreenshot(of: app, named: "食べないことが多いと答えたあとのカード")

        app.openAccountScreen()
        app.buttons["personal-notes-row"].tap()
        let picker = app.element("missing-meal-answer-lunch", containing: "お昼")
        XCTAssertTrue(app.scrollUntilExists(picker))
        XCTAssertTrue(waitUntilHittable(picker))
        attachScreenshot(of: app, named: "あなたについて覚えることの、記録が無い日の数え方")
        picker.tap()
        let forgotten = app.buttons["書き忘れが多い"]
        XCTAssertTrue(waitUntilHittable(forgotten))
        forgotten.tap()
        XCTAssertTrue(app.staticText(containing: "書き忘れが多い").waitForExistence(timeout: 5))

        app.tapBack(from: "あなたについて覚えること")
        app.navigationBars["アカウント"].buttons["完了"].tap()
        assertAnswered("お昼：書き忘れが多い")
    }

    func test_答えたあとに変えるを押すと選び直せること() {
        XCTAssertTrue(waitUntilHittable(choice("書き忘れが多い")))
        choice("書き忘れが多い").tap()
        assertAnswered("お昼：書き忘れが多い")

        let change = app.buttons["missing-meal-question-change"]
        XCTAssertTrue(waitUntilHittable(change))
        change.tap()
        XCTAssertTrue(waitUntilHittable(choice("食べないことが多い")))
        attachScreenshot(of: app, named: "変えるを押して選び直すカード")
        choice("食べないことが多い").tap()
        assertAnswered("お昼：食べないことが多い")
    }

    private func choice(_ label: String) -> XCUIElement {
        app.element("missing-meal-question-choice", containing: label)
    }

    private func assertAnswered(_ text: String) {
        XCTAssertTrue(
            app.element("missing-meal-question-answered", containing: text)
                .waitForExistence(timeout: 5))
    }
}
