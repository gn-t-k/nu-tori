import XCTest

@MainActor
final class KeepUnconfirmedPhotoAfterRelaunchUITests: XCTestCase {
    private var app = XCUIApplication()
    private let drafts = UUID().uuidString

    override func setUp() async throws {
        try await super.setUp()
        continueAfterFailure = false
        app = launch()
        XCTAssertTrue(app.addMealButton.waitForExistence(timeout: 5))
        XCTAssertTrue(app.takePhoto())
        XCUIDevice.shared.press(.home)
        XCTAssertTrue(app.wait(for: .runningBackground, timeout: 10))
        app.terminate()
    }

    func test_写真を使用を押さずに終了して開き直すと写真が入力欄に載っていること() {
        app = launch()
        XCTAssertTrue(app.composerPhotos.firstMatch.waitForExistence(timeout: 10))
        XCTAssertEqual(app.composerPhotos.count, 1)
        XCTAssertTrue(app.buttons["composer-send"].isEnabled)
        attachScreenshot(of: app, named: "確かめずに閉じた写真の載った入力欄")
    }

    private func launch() -> XCUIApplication {
        .launched(
            account: "signed-in", api: "meal-estimation", healthLatestKilograms: nil,
            composerDrafts: drafts, timeZone: "Asia/Tokyo")
    }
}
