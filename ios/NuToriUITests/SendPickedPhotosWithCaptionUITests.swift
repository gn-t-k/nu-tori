import XCTest

@MainActor
final class SendPickedPhotosWithCaptionUITests: XCTestCase {
    private var app = XCUIApplication()

    override func setUp() async throws {
        try await super.setUp()
        continueAfterFailure = false
        app = .launched(
            account: .signedIn, api: .mealEstimation, healthLatestKilograms: nil,
            pickedPhotos: UITestLaunchValues.PickedPhotos(
                source: .takenAt(exifDateTimes: [
                    "2026:10:04 12:10:00", "2026:10:04 12:12:00",
                    "2026:10:04 19:30:00", "2026:10:04 19:32:00",
                ])),
            now: .morningBeforeNotice,
            timeZone: "Asia/Tokyo")
        XCTAssertTrue(app.addMealButton.waitForExistence(timeout: 5))
    }

    func test_選んだ写真に文を添えて送ると撮影時刻で分かれた食事が1つのメッセージに付くこと() {
        XCTAssertTrue(app.pickPhotos())
        app.composerField.typeText("どちらもご飯は大盛り")
        XCTAssertFalse(app.buttons["meal-card"].exists)
        attachScreenshot(of: app, named: "入力欄に載った選んだ写真と添えた文")

        XCTAssertTrue(app.sendPickedPhotos())
        let cards = app.buttons.matching(identifier: "meal-card")
        XCTAssertTrue(cards.element(boundBy: 1).waitForExistence(timeout: 10))
        XCTAssertEqual(cards.count, 2)
        XCTAssertTrue(cards.element(boundBy: 0).label.contains("12:10"))
        XCTAssertTrue(cards.element(boundBy: 1).label.contains("19:30"))
        XCTAssertFalse(app.buttons["resend-as-conversation"].exists)
        attachScreenshot(of: app, named: "1つのメッセージに付いた2つの食事")

        app.otherElements["timeline"].swipeDown()
        let messages = app.descendants(matching: .any).matching(identifier: "sent-text-bubble")
        XCTAssertTrue(messages.firstMatch.waitForExistence(timeout: 5))
        XCTAssertEqual(messages.count, 1)
        XCTAssertTrue(messages.firstMatch.label.contains("どちらもご飯は大盛り"))
        attachScreenshot(of: app, named: "2つの食事が付いたメッセージの文")
    }
}
