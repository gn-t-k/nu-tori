import XCTest

@MainActor
final class ShowTodayIntakeWithoutGoalUITests: XCTestCase {
    override func setUp() async throws {
        try await super.setUp()
        continueAfterFailure = false
    }

    func test_目標が無いと今日にも過去の日にも食べた量とPFCの量が出て料理を載せると足したあとの量になること() {
        let app = launchApp(textSize: nil)
        let intake = app.buttons["today-intake"]
        XCTAssertTrue(
            waitUntil(
                intake, matches: "label CONTAINS %@", "食べた 0 kcal、たんぱく質 0 g、脂質 0 g、炭水化物 0 g"))

        XCTAssertTrue(app.openEatenSheet())
        let yesterday = app.buttons["day-row-2026-01-20"]
        XCTAssertTrue(app.scrollUntilExists(yesterday))
        XCTAssertTrue(
            waitUntil(
                yesterday, matches: "value CONTAINS %@",
                "4,800 kcal、たんぱく質 240 g、脂質 144 g、炭水化物 624 g"))
        attachScreenshot(of: app, named: "目標が無い人の食べた量のシート")
        app.navigationBars["食べた量"].buttons["完了"].tap()

        app.composerField.tap()
        let protein = app.usualDishSuggestion("プロテイン")
        XCTAssertTrue(protein.waitForExistence(timeout: 5))
        protein.tap()
        XCTAssertTrue(
            waitUntil(
                intake, matches: "label CONTAINS %@",
                "送ると 食べた 120 kcal、たんぱく質 6 g、脂質 4 g、炭水化物 16 g"))
        attachScreenshot(of: app, named: "目標が無い人がいつもの料理を載せた今日の量")

        app.buttons["composer-send"].tap()
        XCTAssertTrue(
            waitUntil(
                intake, matches: "label BEGINSWITH %@", "今日、食べた 120 kcal、たんぱく質 6 g"))
        attachScreenshot(of: app, named: "目標が無い人の今日の量")
    }

    func test_目標が無い人のいちばん大きな文字でも今日の量が画面に収まり過去の日の行まで読めること() {
        let app = launchApp(textSize: .accessibility5)
        let intake = app.buttons["today-intake"]
        XCTAssertTrue(app.windows.firstMatch.frame.contains(intake.frame))
        XCTAssertGreaterThanOrEqual(intake.frame.minY, app.buttons["account"].frame.maxY)
        XCTAssertLessThanOrEqual(intake.frame.maxY, app.addMealButton.frame.minY)

        XCTAssertTrue(app.openEatenSheet())
        XCTAssertTrue(
            app.scrollUntilExists(app.buttons["day-row-2026-01-20"], maxSwipes: 8))
        attachScreenshot(of: app, named: "いちばん大きな文字で目標が無い人の過去の日の行")
    }

    private func launchApp(textSize: UITestTextSize?) -> XCUIApplication {
        let app = XCUIApplication.launched(
            account: .signedIn, api: .usualDishes, healthLatestKilograms: nil,
            now: .listingSampleWednesday, timeZone: "Asia/Tokyo", textSize: textSize)
        XCTAssertTrue(app.buttons["today-intake"].waitForExistence(timeout: 10))
        return app
    }
}
