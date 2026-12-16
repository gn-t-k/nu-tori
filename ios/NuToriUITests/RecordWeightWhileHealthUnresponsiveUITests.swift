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
    }

    func test_ヘルスケアが返事をしなくても前の記録が出て入力欄の体重から記録できること() {
        XCTAssertTrue(app.staticText(containing: "72.6 kg").waitForExistence(timeout: 5))
        attachScreenshot(of: app, named: "ヘルスケアが返事をしないときのタイムライン")
        app.recordWeightTwoTenthsLower()
        XCTAssertTrue(app.staticText(containing: "72.4 kg").waitForExistence(timeout: 5))
        XCTAssertFalse(app.weightEntryRecordButton.exists)
        app.buttons["composer-weight"].tap()
        XCTAssertTrue(app.weightEntryRecordButton.waitForExistence(timeout: 5))
        attachScreenshot(of: app, named: "ヘルスケアが返事をしないときに2回目に開いた体重のシート")
    }
}
