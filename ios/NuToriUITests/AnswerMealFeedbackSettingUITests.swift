import XCTest

@MainActor
final class AnswerMealFeedbackSettingUITests: XCTestCase {
    private var app = XCUIApplication()

    override func setUp() async throws {
        try await super.setUp()
        continueAfterFailure = false
        app = .launched(
            account: "signed-in", api: "meal-feedback", healthLatestKilograms: nil,
            pickedPhotos: UITestPickedPhotos(source: .solidColors(count: 1)),
            timeZone: "Asia/Tokyo")
        XCTAssertTrue(app.chooseFromAddMealMenu("写真を選ぶ"))
    }

    func test_最初のフィードバックで出さないと答えアカウント画面でオンに戻せること() {
        let feedback = app.element("meal-feedback", containing: "親子丼 2 杯半ほど")
        XCTAssertTrue(feedback.waitForExistence(timeout: 30))
        let hide = app.buttons["meal-feedback-answer-hide"]
        XCTAssertTrue(waitUntilHittable(hide))
        XCTAssertTrue(app.buttons["meal-feedback-answer-show"].exists)
        attachScreenshot(of: app, named: "出すかを聞く食後のフィードバック")

        hide.tap()
        XCTAssertTrue(
            app.element("meal-feedback-answered", containing: "出しません")
                .waitForExistence(timeout: 5))
        XCTAssertTrue(hide.waitForNonExistence(timeout: 5))
        XCTAssertTrue(feedback.exists)
        let openAccount = app.buttons["meal-feedback-open-account"]
        XCTAssertTrue(waitUntilHittable(openAccount))
        attachScreenshot(of: app, named: "出さないと答えたあとの食後のフィードバック")

        openAccount.tap()
        XCTAssertTrue(app.otherElements["account-screen"].waitForExistence(timeout: 5))
        let setting = app.switches["食後のフィードバック"]
        XCTAssertTrue(app.scrollUntilExists(setting))
        XCTAssertTrue(waitUntil(setting, matches: "value == %@", "0"))
        attachScreenshot(of: app, named: "食後のフィードバックがオフのアカウント画面")

        // 行の真ん中を押してもスイッチは動かないので、右端を押す
        setting.coordinate(withNormalizedOffset: CGVector(dx: 0.93, dy: 0.5)).tap()
        XCTAssertTrue(waitUntil(setting, matches: "value == %@", "1"))
        app.navigationBars["アカウント"].buttons["完了"].tap()
        XCTAssertTrue(
            app.element("meal-feedback-answered", containing: "フィードバックを出します")
                .waitForExistence(timeout: 5))
        attachScreenshot(of: app, named: "アカウント画面でオンに戻したあとの食後のフィードバック")
    }
}
