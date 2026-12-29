import XCTest

@MainActor
final class PreviewUsualDishesAgainstGuideUITests: XCTestCase {
    private var app = XCUIApplication()

    override func setUp() async throws {
        try await super.setUp()
        continueAfterFailure = false
        app = .launched(
            account: "signed-in", api: "listing-sample-text-meal", healthLatestKilograms: nil,
            now: .listingSampleWednesday, cacheHoldsRecords: true, timeZone: "Asia/Tokyo")
        XCTAssertTrue(app.buttons["today-intake"].waitForExistence(timeout: 10))
    }

    func test_いつもの料理を載せるたびに送ったあとの残りが目安を超えるまで変わること() {
        let intake = app.buttons["today-intake"]
        XCTAssertTrue(waitUntil(intake, matches: "label CONTAINS %@", "あと 1,750 kcal"))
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

    func test_いつもの料理を載せたまま文を書き足せること() {
        app.composerField.tap()
        let suggestion = app.usualDishSuggestion("親子丼")
        XCTAssertTrue(suggestion.waitForExistence(timeout: 5))
        suggestion.tap()
        let oyakodon = app.attachedUsualDish("親子丼")
        XCTAssertTrue(oyakodon.waitForExistence(timeout: 5))

        app.composerField.typeText("ご飯は150g")
        XCTAssertTrue(waitUntil(app.composerField, matches: "value == %@", "ご飯は150g"))
        XCTAssertTrue(oyakodon.exists)
        attachScreenshot(of: app, named: "いつもの料理を載せて文を書き足した入力欄")
    }

    func test_今日の残りから開いた一覧に日ごとの食べた量と体重が並ぶこと() {
        app.buttons["today-intake"].tap()
        let yesterday = app.buttons["day-row-2026-01-20"]
        XCTAssertTrue(yesterday.waitForExistence(timeout: 5))
        XCTAssertTrue(waitUntil(yesterday, matches: "value CONTAINS %@", "体重 77.7 kg"))
        XCTAssertTrue(waitUntil(yesterday, matches: "value CONTAINS %@", "kcal"))
        attachScreenshot(of: app, named: "食べた量と体重が並ぶ過去の日の一覧")
    }
}
