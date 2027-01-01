import XCTest

@MainActor
final class RecordWeightAtLargestTextUITests: XCTestCase {
    private var app = XCUIApplication()

    override func setUp() async throws {
        try await super.setUp()
        continueAfterFailure = false
        app = .launched(
            account: .signedIn, api: .online, healthLatestKilograms: nil, timeZone: nil,
            textSize: .accessibility5)
    }

    func test_いちばん大きな文字でも未記録の体重の丸が書く欄の上で画面に収まって見え押すと体重のシートが開くこと() {
        let weight = app.buttons["composer-weight"]
        XCTAssertTrue(weight.waitForExistence(timeout: 5))
        XCTAssertEqual(
            weight.frame.midY, app.addMealButton.frame.midY, accuracy: 1)
        XCTAssertLessThanOrEqual(weight.frame.maxY, app.composerField.frame.minY)
        XCTAssertTrue(app.windows.firstMatch.frame.contains(weight.frame))
        attachScreenshot(of: app, named: "いちばん大きな文字の入力欄")
        weight.tap()
        XCTAssertTrue(app.otherElements["weight-entry-sheet"].waitForExistence(timeout: 5))
        attachScreenshot(of: app, named: "いちばん大きな文字の体重のシート")
    }

    func test_いちばん大きな文字で体重のシートを閉じると今日の残りが戻ること() {
        let weight = app.buttons["composer-weight"]
        XCTAssertTrue(weight.waitForExistence(timeout: 5))
        weight.tap()
        let sheet = app.otherElements["weight-entry-sheet"]
        XCTAssertTrue(sheet.waitForExistence(timeout: 5))
        app.buttons["キャンセル"].firstMatch.tap()
        XCTAssertTrue(sheet.waitForNonExistence(timeout: 5))
        XCTAssertTrue(app.buttons["today-intake"].waitForExistence(timeout: 5))
        XCTAssertTrue(waitUntilHittable(weight))
        attachScreenshot(of: app, named: "体重のシートを閉じたあとのいちばん大きな文字の入力欄")
    }
}
