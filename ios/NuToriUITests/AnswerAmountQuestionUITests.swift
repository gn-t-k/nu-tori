import XCTest

@MainActor
final class AnswerAmountQuestionUITests: XCTestCase {
    private var app = XCUIApplication()

    override func setUp() async throws {
        try await super.setUp()
        continueAfterFailure = false
        app = .launched(
            account: .signedIn, api: .amountQuestion, healthLatestKilograms: nil,
            pickedPhotos: UITestLaunchValues.PickedPhotos(source: .solidColors(count: 1)),
            timeZone: "Asia/Tokyo")
        XCTAssertTrue(app.recordPickedPhotos())
        XCTAssertTrue(
            app.element("amount-question-title", containing: "今は 200 g で見積もり")
                .waitForExistence(timeout: 30))
    }

    func test_大盛りと答えるとカードのカロリーが増え2度目の同じ答えを覚えて元に戻せること() {
        assertCard("464 kcal")
        XCTAssertTrue(waitUntilHittable(choice("大盛り")))
        attachScreenshot(of: app, named: "ご飯の量を聞く食事のカード")

        choice("大盛り").tap()
        assertAnswered("ご飯 300 g（+156 kcal）")
        assertCard("620 kcal")
        XCTAssertTrue(choice("大盛り").waitForNonExistence(timeout: 5))
        let remembered = app.element("amount-question-remembered", containing: "ご飯は 300 g")
        XCTAssertTrue(remembered.waitForExistence(timeout: 30))
        let undo = app.buttons["amount-question-undo"]
        XCTAssertTrue(waitUntilHittable(undo))
        attachScreenshot(of: app, named: "ご飯の量に答えて覚えたあとの食事のカード")

        undo.tap()
        XCTAssertTrue(remembered.waitForNonExistence(timeout: 5))
        assertAnswered("ご飯 300 g（+156 kcal）")
        attachScreenshot(of: app, named: "覚えたご飯の量を元に戻したあとの食事のカード")
    }

    func test_答えたあとに変えるを押すと選び直せること() {
        XCTAssertTrue(waitUntilHittable(choice("ふつう")))
        choice("ふつう").tap()
        assertAnswered("ご飯 200 g")
        assertCard("464 kcal")
        attachScreenshot(of: app, named: "見積もりと同じ量を答えたあとの食事のカード")

        let change = app.buttons["amount-question-change"]
        XCTAssertTrue(waitUntilHittable(change))
        change.tap()
        XCTAssertTrue(waitUntilHittable(choice("軽め")))
        attachScreenshot(of: app, named: "ご飯の量を変えるときの食事のカード")
        choice("軽め").tap()
        assertAnswered("ご飯 150 g（−78 kcal）")
        assertCard("386 kcal")
    }

    func test_数字で入れた量で答えられること() {
        let type = app.buttons["amount-question-type"]
        XCTAssertTrue(waitUntilHittable(type))
        type.tap()
        let grams = app.textFields["amount-question-grams"]
        XCTAssertTrue(grams.waitForExistence(timeout: 5))
        XCTAssertTrue(app.keyboards.firstMatch.waitForExistence(timeout: 5))
        let record = app.buttons["amount-question-record"]
        XCTAssertFalse(record.isEnabled)
        grams.typeText("230")
        XCTAssertTrue(waitUntilHittable(record))
        attachScreenshot(of: app, named: "ご飯の量を数字で入れる食事のカード")

        record.tap()
        assertAnswered("ご飯 230 g（+47 kcal）")
        assertCard("511 kcal")
    }

    private func choice(_ label: String) -> XCUIElement {
        app.element("amount-question-choice", containing: label)
    }

    private func assertAnswered(_ text: String) {
        XCTAssertTrue(
            app.element("amount-question-answered", containing: text).waitForExistence(timeout: 5))
    }

    private func assertCard(_ kilocalories: String) {
        XCTAssertTrue(
            waitUntil(app.buttons["meal-card"], matches: "label CONTAINS %@", kilocalories))
    }
}
