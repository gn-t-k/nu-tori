import XCTest

@MainActor
final class WriteTextWithUsualDishUITests: XCTestCase {
    func test_今日の記録があるときにいつもの料理を載せたまま文を書き足せること() {
        continueAfterFailure = false
        let app = XCUIApplication.launched(
            account: .signedIn, api: .listingSampleBeforeDinner, healthLatestKilograms: nil,
            now: .listingSampleWednesdayBeforeDinner, cacheHoldsRecords: true,
            timeZone: "Asia/Tokyo")
        let intake = app.buttons["today-intake"]
        XCTAssertTrue(intake.waitForExistence(timeout: 10))
        XCTAssertTrue(waitUntil(intake, matches: "label CONTAINS %@", "あと 681 kcal"))
        let summaryHeight = intake.frame.height

        app.composerField.tap()
        let suggestion = app.usualDishSuggestion("親子丼")
        XCTAssertTrue(suggestion.waitForExistence(timeout: 5))
        let addMealBeforeAttaching = app.addMealButton.frame
        suggestion.tap()
        let oyakodon = app.attachedUsualDish("親子丼")
        XCTAssertTrue(oyakodon.waitForExistence(timeout: 5))
        XCTAssertTrue(
            waitUntil(intake, matches: "label CONTAINS %@", "送ると 目安どおり 1,637 kcal"))
        XCTAssertTrue(waitUntil { intake.frame.height > summaryHeight })
        XCTAssertEqual(app.addMealButton.frame.midY, addMealBeforeAttaching.midY, accuracy: 1)

        app.composerField.typeText("ご飯は150g")
        XCTAssertTrue(waitUntil(app.composerField, matches: "value == %@", "ご飯は150g"))
        XCTAssertTrue(oyakodon.exists)
        attachScreenshot(of: app, named: "いつもの料理を載せて文を書き足した入力欄")

        app.buttons["親子丼を外す"].tap()
        XCTAssertTrue(waitUntil { abs(intake.frame.height - summaryHeight) < 1 })
        attachScreenshot(of: app, named: "載せた料理を外して1行に戻った今日の残り")
    }
}
