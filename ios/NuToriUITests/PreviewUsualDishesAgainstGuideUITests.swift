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

    func test_今日の記録があるときにいつもの料理を載せて目安を超えると超過が出ること() {
        app = .launched(
            account: "signed-in", api: "listing-sample-before-dinner", healthLatestKilograms: nil,
            now: .listingSampleWednesdayBeforeDinner, cacheHoldsRecords: true,
            timeZone: "Asia/Tokyo")
        let intake = app.buttons["today-intake"]
        XCTAssertTrue(intake.waitForExistence(timeout: 10))
        XCTAssertTrue(waitUntil(intake, matches: "label CONTAINS %@", "あと 782 kcal"))
        app.composerField.tap()
        let suggestions = app.buttons.matching(identifier: "composer-usual-dish-suggestion")
        XCTAssertTrue(suggestions.firstMatch.waitForExistence(timeout: 5))

        for _ in 0..<7 where !intake.label.contains("送ると 超過") {
            suggestions.firstMatch.tap()
        }
        XCTAssertTrue(waitUntil(intake, matches: "label CONTAINS %@", "送ると 超過"))
        attachScreenshot(of: app, named: "今日の記録にいつもの料理を足して目安を超える残り")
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
