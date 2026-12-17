import XCTest

@MainActor
final class RecordWeightWhileHealthUnresponsiveUITests: XCTestCase {
    private var app = XCUIApplication()

    override func setUp() async throws {
        try await super.setUp()
        continueAfterFailure = false
        app = .launched(
            account: "signed-in", api: "previous-day", healthLatestKilograms: nil,
            healthResponds: false, timeZone: nil)
        XCTAssertTrue(app.buttons["composer-weight"].waitForExistence(timeout: 5))
    }

    func test_ヘルスケアが返事をしなくてもサーバーの記録がタイムラインに出ること() {
        XCTAssertTrue(app.staticText(containing: "72.6 kg").waitForExistence(timeout: 5))
        attachScreenshot(of: app, named: "ヘルスケアが返事をしないときのタイムライン")
    }

    func test_ヘルスケアが返事をしなくても体重のシートが開くこと() {
        app.buttons["composer-weight"].tap()
        XCTAssertTrue(app.weightEntryRecordButton.waitForExistence(timeout: 5))
        attachScreenshot(of: app, named: "ヘルスケアが返事をしないときの体重のシート")
    }

    func test_ヘルスケアが返事をしなくても記録した体重がタイムラインに出てシートが閉じること() {
        app.buttons["composer-weight"].tap()
        XCTAssertTrue(app.weightEntryRecordButton.waitForExistence(timeout: 5))
        app.weightEntryRecordButton.tap()
        XCTAssertTrue(app.weightEntryRecordButton.waitForNonExistence(timeout: 5))
        XCTAssertTrue(app.buttons["weight-row"].waitForExistence(timeout: 5))
        attachScreenshot(of: app, named: "ヘルスケアが返事をしないときに記録した体重")
    }
}
