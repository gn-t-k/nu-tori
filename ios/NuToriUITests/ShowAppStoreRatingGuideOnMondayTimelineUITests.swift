import XCTest

@MainActor
final class ShowAppStoreRatingGuideOnMondayTimelineUITests: XCTestCase {
    private var app = XCUIApplication()

    override func setUp() async throws {
        try await super.setUp()
        continueAfterFailure = false
        app = .launched(
            account: "signed-in", api: "app-store-rating", healthLatestKilograms: nil,
            now: .morningAfterNotice, timeZone: "Asia/Tokyo")
        XCTAssertTrue(app.buttons["weekly-review-card"].waitForExistence(timeout: 5))
    }

    func test_1日の目安の変更の知らせの下に評価のお願いが出てアカウントの画面にも行があること() {
        let changeNotice = app.descendants(matching: .any)["daily-guide-change-notice"]
        let openButton = app.buttons["app-store-rating-guide-open"]
        XCTAssertTrue(openButton.waitForExistence(timeout: 5))
        XCTAssertTrue(changeNotice.exists)
        XCTAssertGreaterThanOrEqual(openButton.frame.minY, changeNotice.frame.maxY)
        attachScreenshot(of: app, named: "評価のお願いがあるタイムライン")

        app.openAccountScreen()
        XCTAssertTrue(
            app.scrollUntilExists(
                app.descendants(matching: .any).matching(
                    NSPredicate(format: "label CONTAINS %@", "App Store で評価する")
                ).firstMatch))
        attachScreenshot(of: app, named: "App Store で評価する行があるアカウントの画面")
    }
}
