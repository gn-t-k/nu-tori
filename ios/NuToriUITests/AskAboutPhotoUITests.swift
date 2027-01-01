import XCTest

@MainActor
final class AskAboutPhotoUITests: XCTestCase {
    private var app = XCUIApplication()

    override func setUp() async throws {
        try await super.setUp()
        continueAfterFailure = false
        app = .launched(
            account: .signedIn, api: .photoConversation, healthLatestKilograms: nil,
            timeZone: "Asia/Tokyo")
        XCTAssertTrue(app.addMealButton.waitForExistence(timeout: 5))
    }

    func test_写真に質問を添えて送ると返事が届き食事として記録し直せること() {
        XCTAssertTrue(app.chooseFromAddMealMenu("写真を撮る"))
        let shutter = app.buttons["camera-shutter"]
        XCTAssertTrue(waitUntilHittable(shutter))
        shutter.tap()
        XCTAssertTrue(app.buttons["camera-use"].waitForExistence(timeout: 10))
        XCTAssertTrue(app.usePhoto())
        XCTAssertTrue(app.keyboards.firstMatch.waitForExistence(timeout: 5))
        app.composerField.typeText("どれがいいかな？")
        app.buttons["composer-send"].tap()

        XCTAssertTrue(app.element("reply", containing: "焼き魚の定食").waitForExistence(timeout: 20))
        XCTAssertTrue(app.element("sent-text-bubble", containing: "どれがいいかな？").exists)
        XCTAssertTrue(app.descendants(matching: .any)["sent-photos"].exists)
        XCTAssertFalse(app.buttons["meal-card"].exists)
        attachScreenshot(of: app, named: "写真に添えた質問への返事")

        let recordAsMeal = app.buttons["record-as-meal"]
        XCTAssertTrue(waitUntilHittable(recordAsMeal))
        recordAsMeal.tap()
        let card = app.buttons["meal-card"]
        XCTAssertTrue(card.waitForExistence(timeout: 10))
        XCTAssertTrue(waitUntil(card, matches: "label CONTAINS %@", "親子丼"))
        XCTAssertFalse(recordAsMeal.exists)
        XCTAssertFalse(app.descendants(matching: .any)["sent-photos"].exists)
        attachScreenshot(of: app, named: "食事として記録した写真")
    }
}
