import XCTest

@MainActor
final class ListOlderDaysAfterScrollingToStartUITests: XCTestCase {
    private var app = XCUIApplication()

    override func setUp() async throws {
        try await super.setUp()
        continueAfterFailure = false
        app = .launched(
            account: "signed-in", api: "day-ring", healthLatestKilograms: nil,
            now: .morningBeforeNotice, timeZone: "Asia/Tokyo")
        XCTAssertTrue(app.staticText(containing: "72.4 kg").waitForExistence(timeout: 5))
    }

    func test_上端まで遡って止めると前の日が足されて見ていた所から動かないこと() {
        let started = app.otherElements["day-section-2026-09-14"]
        XCTAssertFalse(started.exists)

        let timeline = app.otherElements["timeline"]
        for _ in 0..<10 where !started.exists {
            timeline.swipeDown()
        }

        XCTAssertTrue(started.waitForExistence(timeout: 5))
        XCTAssertTrue(waitUntilHittable(app.otherElements["day-section-2026-09-21"]))
        XCTAssertTrue(
            waitUntil(app.buttons["day-list-button"], matches: "label == %@", "9月21日（月）"))
        attachScreenshot(of: app, named: "上端まで遡って前の日が足されたタイムライン")
    }
}
