import XCTest

@MainActor
final class AttachUsualDishesAtLargestTextUITests: XCTestCase {
    private var app = XCUIApplication()

    override func setUp() async throws {
        try await super.setUp()
        continueAfterFailure = false
    }

    func test_いちばん大きな文字で候補を2品載せて文を書いても操作できること() {
        launch(textSize: .accessibility5)
        attachSuggestion(named: "プロテイン")
        attachSuggestion(named: "バナナ")
        attachScreenshot(of: app, named: "いちばん大きな文字で2品を載せた入力欄")

        let protein = app.attachedUsualDish("プロテイン")
        let remove = app.buttons["プロテインを外す"]
        XCTAssertLessThanOrEqual(protein.frame.maxX, remove.frame.minX)
        assertMovesSideways(protein)
        assertMovesSideways(app.usualDishSuggestion("ギリシャヨーグルト"))

        app.composerField.typeText("ごはん\nみそしる\nつけもの")
        XCTAssertTrue(waitUntilHittable(app.buttons["composer-send"]))
        attachScreenshot(of: app, named: "いちばん大きな文字で2品と3行の文を載せた入力欄")
    }

    func test_2番目に大きな文字で候補を載せても操作できること() {
        launch(textSize: .accessibility4)
        attachSuggestion(named: "プロテイン")
        XCTAssertTrue(waitUntilHittable(app.buttons["composer-send"]))
        attachScreenshot(of: app, named: "2番目に大きな文字で1品を載せた入力欄")
    }

    func test_いちばん大きな文字で過去の食事を載せて書く欄を押しても操作できること() {
        launch(textSize: .accessibility5)
        let card = app.mealCard(containingAll: ["トマト"])
        XCTAssertTrue(card.waitForExistence(timeout: 10))
        let repeatButton = app.buttons["同じものを記録"]
        for _ in 0..<5 where !repeatButton.exists {
            card.press(forDuration: 1)
            _ = repeatButton.waitForExistence(timeout: 2)
        }
        repeatButton.tap()
        XCTAssertTrue(app.attachedUsualDish("トマト").waitForExistence(timeout: 5))
        app.composerField.tap()
        XCTAssertTrue(app.keyboards.firstMatch.waitForExistence(timeout: 5))
        XCTAssertTrue(waitUntilHittable(app.buttons["composer-send"]))
        attachScreenshot(of: app, named: "いちばん大きな文字で過去の食事を載せた入力欄")
    }

    private func launch(textSize: UITestTextSize) {
        app = .launched(
            account: .signedIn, api: .usualDishes, healthLatestKilograms: nil,
            timeZone: "Asia/Tokyo", textSize: textSize)
        XCTAssertTrue(app.composerField.waitForExistence(timeout: 5))
    }

    private func attachSuggestion(named name: String) {
        let suggestion = app.usualDishSuggestion(name)
        if !suggestion.exists {
            app.composerField.tap()
        }
        XCTAssertTrue(suggestion.waitForExistence(timeout: 5))
        XCTAssertEqual(suggestion.frame.midY, app.addMealButton.frame.midY, accuracy: 1)
        suggestion.tap()
        XCTAssertTrue(app.attachedUsualDish(name).waitForExistence(timeout: 5))
    }

    private func assertMovesSideways(_ element: XCUIElement) {
        let before = element.frame.minX
        let start = element.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.5))
        start.press(forDuration: 0.1, thenDragTo: start.withOffset(CGVector(dx: -120, dy: 0)))
        XCTAssertTrue(waitUntil { element.frame.minX < before })
        attachScreenshot(of: app, named: "横に送った入力欄の行")
    }
}
