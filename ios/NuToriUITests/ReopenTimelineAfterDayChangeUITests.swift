import XCTest

@MainActor
final class ReopenTimelineAfterDayChangeUITests: XCTestCase {
    private var app = XCUIApplication()

    override func setUp() async throws {
        try await super.setUp()
        continueAfterFailure = false
        app = .launched(
            account: "signed-in", api: "meal-estimation", healthLatestKilograms: nil,
            pickedPhotos: UITestPickedPhotos(source: .solidColors(count: 1)),
            now: .morningBeforeNotice,
            dayPassesOnReturn: true,
            timeZone: "Asia/Tokyo")
        XCTAssertTrue(app.buttons["composer-photos"].waitForExistence(timeout: 5))
        reopenOnNextDay(titled: "10月6日（火）")
        recordMealsFillingScreens(on: "2026-10-06")
        reopenOnNextDay(titled: "10月7日（水）")
        recordMealsFillingScreens(on: "2026-10-07")
    }

    func test_日付が変わってから開き直すと今日の区切りが一番下に見えること() {
        reopenOnNextDay(titled: "10月8日（木）")

        let today = app.otherElements["day-section-2026-10-08"]
        XCTAssertTrue(today.waitForExistence(timeout: 5))
        XCTAssertTrue(waitUntilHittable(today))
        attachScreenshot(of: app, named: "日付が変わってから開き直したタイムライン")
    }

    private static let mealsPerDay = 7

    private func recordMealsFillingScreens(on day: String) {
        let section = app.otherElements["day-section-\(day)"]
        XCTAssertTrue(section.waitForExistence(timeout: 5))
        let cardMinHeight: CGFloat = 200
        for _ in 0..<Self.mealsPerDay {
            let height = section.frame.height
            app.buttons["composer-photos"].tap()
            XCTAssertTrue(waitUntil { section.frame.height > height + cardMinHeight })
        }
        XCTAssertGreaterThan(section.frame.height, app.frame.height * 2)
        app.otherElements["timeline"].swipeUp()
        let cards = app.buttons.matching(identifier: "meal-card")
        let count = cards.count
        XCTAssertGreaterThan(count, 0)
        XCTAssertTrue(waitUntilHittable(cards.element(boundBy: count - 1)))
    }

    private func reopenOnNextDay(titled title: String) {
        XCUIDevice.shared.press(.home)
        XCTAssertTrue(app.wait(for: .runningBackground, timeout: 10))
        app.activate()
        XCTAssertTrue(app.wait(for: .runningForeground, timeout: 10))
        XCTAssertTrue(app.navigationBars[title].waitForExistence(timeout: 10))
    }
}
