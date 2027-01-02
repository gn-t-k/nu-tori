import XCTest

@MainActor
final class ShowTodayIntakeAtLargestTextUITests: XCTestCase {
    private var app = XCUIApplication()

    override func setUp() async throws {
        try await super.setUp()
        continueAfterFailure = false
        app = .launched(
            account: .signedIn, api: .listingSample, healthLatestKilograms: nil,
            now: .listingSampleWednesday, cacheHoldsRecords: true, timeZone: "Asia/Tokyo",
            textSize: .accessibility5)
        XCTAssertTrue(app.buttons["today-intake"].waitForExistence(timeout: 10))
    }

    func test_いちばん大きな文字でも上の並びが重ならず今日の残りが入力欄の上に収まること() {
        attachScreenshot(of: app, named: "いちばん大きな文字のタイムライン")
        let window = app.windows.firstMatch.frame
        let goal = app.buttons["goal-link"].frame
        let account = app.buttons["account"].frame
        XCTAssertLessThanOrEqual(goal.maxX, account.minX)
        XCTAssertTrue(window.contains(goal.union(account)))

        XCTAssertTrue(
            waitUntil(
                app.buttons["today-intake"], matches: "label CONTAINS %@", "kcal、たんぱく質 "))
        let intake = app.buttons["today-intake"].frame
        XCTAssertTrue(window.contains(intake))
        XCTAssertGreaterThanOrEqual(intake.minY, goal.maxY)
        XCTAssertLessThanOrEqual(intake.maxY, app.addMealButton.frame.minY)

        app.buttons["today-intake"].tap()
        let yesterday = app.buttons["day-row-2026-01-20"]
        XCTAssertTrue(waitUntilHittable(yesterday))
        XCTAssertLessThanOrEqual(yesterday.frame.maxY, app.buttons["today-intake"].frame.minY)
        let average = app.descendants(matching: .any)["day-list-average"]
        XCTAssertTrue(average.exists)
        XCTAssertTrue(window.contains(average.frame))
        attachScreenshot(of: app, named: "いちばん大きな文字の過去の日の一覧")
    }

    func test_いちばん大きな文字で過去の日へ遡ると上の日付が両脇のボタンに重ならず出ること() {
        XCTAssertFalse(app.shownDay.exists)
        let timeline = app.otherElements["timeline"]
        for _ in 0..<10 where !app.shownDay.exists {
            timeline.swipeDown()
        }
        let day = app.shownDay.frame
        XCTAssertLessThanOrEqual(app.buttons["goal-link"].frame.maxX, day.minX)
        XCTAssertLessThanOrEqual(day.maxX, app.buttons["account"].frame.minX)
        attachScreenshot(of: app, named: "いちばん大きな文字で過去の日を見ているタイムライン")
    }

    func test_いちばん大きな文字でキーボードが出ているあいだは今日の残りを引っ込めて記録の見える所を残すこと() {
        app.composerField.tap()
        XCTAssertTrue(app.keyboards.firstMatch.waitForExistence(timeout: 5))
        XCTAssertTrue(app.buttons["today-intake"].waitForNonExistence(timeout: 5))
        XCTAssertGreaterThan(
            app.addMealButton.frame.minY, app.buttons["goal-link"].frame.maxY)
        attachScreenshot(of: app, named: "いちばん大きな文字でキーボードを出したタイムライン")
    }
}
