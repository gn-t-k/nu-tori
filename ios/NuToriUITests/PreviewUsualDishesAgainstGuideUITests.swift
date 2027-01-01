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

        app.buttons["composer-send"].tap()
        XCTAssertTrue(
            waitUntil(intake, matches: "label BEGINSWITH %@", "今日、目安どおり 1,637 kcal"))
        attachScreenshot(of: app, named: "目安どおりになった今日の残り")
    }

    func test_今日の残りから開いた一覧に直近7日の平均と日ごとの食べた量と体重が並ぶこと() {
        let intake = app.buttons["today-intake"]
        let summaryHeight = intake.frame.height
        intake.tap()
        let yesterday = app.buttons["day-row-2026-01-20"]
        XCTAssertTrue(yesterday.waitForExistence(timeout: 5))
        XCTAssertTrue(waitUntil { intake.frame.height > summaryHeight })
        XCTAssertTrue(waitUntil(yesterday, matches: "value CONTAINS %@", "体重 77.7 kg"))
        XCTAssertTrue(waitUntil(yesterday, matches: "value CONTAINS %@", "kcal"))
        XCTAssertTrue(
            waitUntil(
                app.descendants(matching: .any)["day-list-average"], matches: "label == %@",
                "直近7日の平均、1,659 kcal、目安より 198 kcal 少ない"))
        attachScreenshot(of: app, named: "直近7日の平均と、食べた量と体重が並ぶ過去の日の一覧")
    }
}
