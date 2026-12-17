import XCTest

@MainActor
final class OpenTimelineWithUnevenDaysUITests: XCTestCase {
    private var app = XCUIApplication()

    override func setUp() async throws {
        try await super.setUp()
        continueAfterFailure = false
        app = .launched(
            account: "signed-in", api: "uneven-days", healthLatestKilograms: nil,
            now: .morningBeforeNotice, cacheHoldsRecords: true, timeZone: "Asia/Tokyo")
    }

    func test_開くと今日の区切りと体重の行が一番下に見えること() {
        let today = app.otherElements["day-section-2026-10-05"]
        XCTAssertTrue(today.waitForExistence(timeout: 5))
        XCTAssertTrue(waitUntilHittable(today))
        XCTAssertTrue(app.buttons["weight-row"].isHittable)
        attachScreenshot(of: app, named: "高さのばらつく日が並んだタイムラインを開いたところ")
    }
}
