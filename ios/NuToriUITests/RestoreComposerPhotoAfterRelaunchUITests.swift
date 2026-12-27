import XCTest

@MainActor
final class RestoreComposerPhotoAfterRelaunchUITests: XCTestCase {
    private var app = XCUIApplication()
    private let drafts = UUID().uuidString

    override func setUp() async throws {
        try await super.setUp()
        continueAfterFailure = false
        app = launch()
        XCTAssertTrue(app.addMealButton.waitForExistence(timeout: 5))
        XCTAssertTrue(app.takePhoto())
        XCTAssertTrue(app.usePhoto())
        XCTAssertTrue(app.keyboards.firstMatch.waitForExistence(timeout: 5))
        app.composerField.typeText("ご飯は大盛り")
        // 裏に回ると、端末への書き込みを終えてから止まる
        XCUIDevice.shared.press(.home)
        XCTAssertTrue(app.wait(for: .runningBackground, timeout: 10))
        app.terminate()
    }

    func test_送る前に終了して開き直しても写真と文が残っていて送れること() {
        app = launch()
        XCTAssertTrue(app.composerPhotos.firstMatch.waitForExistence(timeout: 10))
        XCTAssertTrue(waitUntil(app.composerField, matches: "value == %@", "ご飯は大盛り"))
        attachScreenshot(of: app, named: "開き直しても残っている写真と文")

        app.buttons["composer-send"].tap()
        let card = app.buttons["meal-card"]
        XCTAssertTrue(card.waitForExistence(timeout: 10))
        XCTAssertTrue(app.element("sent-text-bubble", containing: "ご飯は大盛り").exists)
        XCTAssertTrue(app.composerPhotos.firstMatch.waitForNonExistence(timeout: 5))
        attachScreenshot(of: app, named: "開き直してから送った食事のカード")
    }

    private func launch() -> XCUIApplication {
        .launched(
            account: "signed-in", api: "meal-estimation", healthLatestKilograms: nil,
            composerDrafts: drafts, timeZone: "Asia/Tokyo")
    }
}
