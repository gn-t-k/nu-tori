import XCTest

@MainActor
final class ShowTodayIntakeAtLargestTextUITests: XCTestCase {
    private var app = XCUIApplication()

    override func setUp() async throws {
        try await super.setUp()
        continueAfterFailure = false
        app = .launched(
            account: "signed-in", api: "listing-sample", healthLatestKilograms: nil,
            now: .listingSampleWednesday, cacheHoldsRecords: true, timeZone: "Asia/Tokyo",
            textSize: .accessibility5)
        XCTAssertTrue(app.buttons["today-intake"].waitForExistence(timeout: 10))
    }

    func test_いちばん大きな文字でも上のボタンが重ならず今日の残りが入力欄の上に収まること() {
        attachScreenshot(of: app, named: "いちばん大きな文字のタイムライン")
        let window = app.windows.firstMatch.frame
        let goal = app.buttons["goal-link"].frame
        let day = app.buttons["day-list-button"].frame
        let account = app.buttons["account"].frame
        XCTAssertLessThanOrEqual(goal.maxX, day.minX)
        XCTAssertLessThanOrEqual(day.maxX, account.minX)
        XCTAssertTrue(window.contains(goal.union(day).union(account)))

        let intake = app.buttons["today-intake"].frame
        XCTAssertTrue(window.contains(intake))
        XCTAssertGreaterThanOrEqual(intake.minY, day.maxY)
        XCTAssertLessThanOrEqual(intake.maxY, app.addMealButton.frame.minY)
    }

    func test_いちばん大きな文字でキーボードが出ているあいだは今日の残りを引っ込めて記録の見える所を残すこと() {
        app.composerField.tap()
        XCTAssertTrue(app.keyboards.firstMatch.waitForExistence(timeout: 5))
        XCTAssertTrue(app.buttons["today-intake"].waitForNonExistence(timeout: 5))
        XCTAssertGreaterThan(
            app.addMealButton.frame.minY, app.buttons["day-list-button"].frame.maxY)
        attachScreenshot(of: app, named: "いちばん大きな文字でキーボードを出したタイムライン")
    }
}
