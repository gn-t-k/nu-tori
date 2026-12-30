import XCTest

@MainActor
final class AnswerMealFeedbackSettingUITests: XCTestCase {
    private var app = XCUIApplication()

    override func setUp() async throws {
        try await super.setUp()
        continueAfterFailure = false
        app = .launched(
            account: .signedIn, api: .mealFeedback, healthLatestKilograms: nil,
            pickedPhotos: UITestLaunchValues.PickedPhotos(source: .solidColors(count: 1)),
            timeZone: "Asia/Tokyo")
        XCTAssertTrue(app.recordPickedPhotos())
        let feedback = app.element("meal-feedback", containing: "たんぱく質がしっかりとれます")
        XCTAssertTrue(feedback.waitForExistence(timeout: 30))
    }

    func test_知りたいことを選ぶと覚えていることに足されること() {
        let energy = app.buttons["meal-feedback-answer-energy"]
        XCTAssertTrue(waitUntilHittable(energy))
        for identifier in ["balance", "micronutrients", "write", "nothing"] {
            XCTAssertTrue(app.buttons["meal-feedback-answer-\(identifier)"].exists)
        }
        attachScreenshot(of: app, named: "知りたいことを聞く食後のフィードバック")

        energy.tap()
        XCTAssertTrue(
            app.element("meal-feedback-answered", containing: "知りたいことに合わせて出します")
                .waitForExistence(timeout: 5))
        XCTAssertTrue(energy.waitForNonExistence(timeout: 5))
        attachScreenshot(of: app, named: "知りたいことを選んだあとの食後のフィードバック")

        openPersonalNotes()
        XCTAssertTrue(
            app.element("personal-note", containing: "食後は、どれくらい食べていいかを知りたい")
                .waitForExistence(timeout: 5))
        attachScreenshot(of: app, named: "選んだ知りたいことが入った「あなたについて覚えること」")
    }

    func test_知りたいことを自分で書くと書いたまま覚えていることに足されること() {
        let write = app.buttons["meal-feedback-answer-write"]
        XCTAssertTrue(waitUntilHittable(write))
        write.tap()
        let body = app.descendants(matching: .any)["personal-note-body"]
        XCTAssertTrue(body.waitForExistence(timeout: 5))
        XCTAssertFalse(app.buttons["保存"].isEnabled)
        attachScreenshot(of: app, named: "知りたいことを書くシート")
        app.buttons["キャンセル"].tap()
        XCTAssertTrue(body.waitForNonExistence(timeout: 5))
        XCTAssertTrue(waitUntilHittable(write))

        write.tap()
        XCTAssertTrue(body.waitForExistence(timeout: 5))
        body.tap()
        body.typeText("腸活したい。鉄分も気になる")
        app.buttons["保存"].tap()
        XCTAssertTrue(
            app.element("meal-feedback-answered", containing: "知りたいことに合わせて出します")
                .waitForExistence(timeout: 5))

        openPersonalNotes()
        XCTAssertTrue(
            app.element("personal-note", containing: "腸活したい。鉄分も気になる")
                .waitForExistence(timeout: 5))
        attachScreenshot(of: app, named: "書いた知りたいことが入った「あなたについて覚えること」")
    }

    func test_何も出さないと答えると覚えていることは足されずアカウント画面でオンに戻せること() {
        let nothing = app.buttons["meal-feedback-answer-nothing"]
        XCTAssertTrue(waitUntilHittable(nothing))
        nothing.tap()
        XCTAssertTrue(
            app.element("meal-feedback-answered", containing: "出しません")
                .waitForExistence(timeout: 5))
        XCTAssertTrue(nothing.waitForNonExistence(timeout: 5))
        attachScreenshot(of: app, named: "何も出さないと答えたあとの食後のフィードバック")

        openPersonalNotes()
        XCTAssertTrue(app.buttons["personal-note-add"].waitForExistence(timeout: 5))
        XCTAssertFalse(app.descendants(matching: .any)["personal-note"].exists)
        app.tapBack(from: "あなたについて覚えること")

        let setting = app.switches["食後のフィードバック"]
        XCTAssertTrue(app.scrollUntilExists(setting))
        XCTAssertTrue(waitUntil(setting, matches: "value == %@", "0"))
        attachScreenshot(of: app, named: "食後のフィードバックがオフのアカウント画面")

        setting.tapSwitch()
        XCTAssertTrue(waitUntil(setting, matches: "value == %@", "1"))
        app.navigationBars["アカウント"].buttons["完了"].tap()
        XCTAssertTrue(
            app.element("meal-feedback-answered", containing: "知りたいことに合わせて出します")
                .waitForExistence(timeout: 5))
        attachScreenshot(of: app, named: "アカウント画面でオンに戻したあとの食後のフィードバック")
    }

    private func openPersonalNotes() {
        let openAccount = app.buttons["meal-feedback-open-account"]
        XCTAssertTrue(waitUntilHittable(openAccount))
        openAccount.tap()
        XCTAssertTrue(app.otherElements["account-screen"].waitForExistence(timeout: 5))
        app.buttons["personal-notes-row"].tap()
        XCTAssertTrue(app.navigationBars["あなたについて覚えること"].waitForExistence(timeout: 5))
    }
}
