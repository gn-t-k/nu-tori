import XCTest

@MainActor
final class PreviewUsualDishesAgainstGuideUITests: XCTestCase {
    private var app = XCUIApplication()

    override func setUp() async throws {
        try await super.setUp()
        continueAfterFailure = false
        app = .launched(
            account: .signedIn, api: .listingSampleTextMeal, healthLatestKilograms: nil,
            now: .listingSampleWednesday, cacheHoldsRecords: true, timeZone: "Asia/Tokyo")
        XCTAssertTrue(app.buttons["today-intake"].waitForExistence(timeout: 10))
    }

    func test_いつもの料理を載せるたびに送ったあとの残りが目安を超えるまで変わること() {
        let intake = app.buttons["today-intake"]
        XCTAssertTrue(waitUntil(intake, matches: "label CONTAINS %@", "あと 1,750 kcal、たんぱく質 あと"))
        app.composerField.tap()
        let suggestions = app.buttons.matching(identifier: "composer-usual-dish-suggestion")
        XCTAssertTrue(suggestions.firstMatch.waitForExistence(timeout: 5))

        suggestions.firstMatch.tap()
        XCTAssertTrue(waitUntil(intake, matches: "label CONTAINS %@", "送ると あと"))
        attachScreenshot(of: app, named: "いつもの料理を載せて目安の内に収まる残り")

        for _ in 0..<7 where !intake.label.contains("送ると 超過") {
            suggestions.firstMatch.tap()
        }
        XCTAssertTrue(waitUntil(intake, matches: "label CONTAINS %@", "送ると 超過"))
        attachScreenshot(of: app, named: "いつもの料理を載せて目安を超える残り")
    }

    func test_今日の記録があるときにいつもの料理を載せて目安を超えると超過が出ること() {
        app = .launched(
            account: .signedIn, api: .listingSampleBeforeDinner, healthLatestKilograms: nil,
            now: .listingSampleWednesdayBeforeDinner, cacheHoldsRecords: true,
            timeZone: "Asia/Tokyo")
        let intake = app.buttons["today-intake"]
        XCTAssertTrue(intake.waitForExistence(timeout: 10))
        XCTAssertTrue(waitUntil(intake, matches: "label CONTAINS %@", "あと 681 kcal"))
        app.composerField.tap()
        let suggestions = app.buttons.matching(identifier: "composer-usual-dish-suggestion")
        XCTAssertTrue(suggestions.firstMatch.waitForExistence(timeout: 5))

        for _ in 0..<7 where !intake.label.contains("送ると 超過") {
            suggestions.firstMatch.tap()
        }
        XCTAssertTrue(waitUntil(intake, matches: "label CONTAINS %@", "送ると 超過"))
        attachScreenshot(of: app, named: "今日の記録にいつもの料理を足して目安を超える残り")
    }

    func test_今日食べた量が目安の幅に入ると残りの代わりに目安どおりと食べた量が出ること() {
        app = .launched(
            account: .signedIn, api: .listingSampleBeforeDinner, healthLatestKilograms: nil,
            now: .listingSampleWednesdayBeforeDinner, cacheHoldsRecords: true,
            timeZone: "Asia/Tokyo")
        let intake = app.buttons["today-intake"]
        XCTAssertTrue(intake.waitForExistence(timeout: 10))
        app.composerField.tap()
        let oyakodon = app.usualDishSuggestion("親子丼")
        XCTAssertTrue(oyakodon.waitForExistence(timeout: 5))

        oyakodon.tap()
        XCTAssertTrue(
            waitUntil(intake, matches: "label CONTAINS %@", "送ると 目安どおり 1,637 kcal"))
        attachScreenshot(of: app, named: "いつもの料理を載せて目安どおりになる残り")
        XCTAssertTrue(app.openEatenSheet())
        XCTAssertTrue(
            waitUntil(
                app.buttons["eaten-today"], matches: "label CONTAINS %@", "目安どおり 1,637 kcal"))
        XCTAssertTrue(app.staticTexts["今日（載せた料理を足すと）"].exists)
        attachScreenshot(of: app, named: "載せた料理を足した今日が出るシート")
        app.navigationBars["食べた量"].buttons["完了"].tap()

        app.buttons["composer-send"].tap()
        XCTAssertTrue(
            waitUntil(intake, matches: "label BEGINSWITH %@", "今日、目安どおり 1,637 kcal"))
        attachScreenshot(of: app, named: "目安どおりになった今日の残り")
    }
}
