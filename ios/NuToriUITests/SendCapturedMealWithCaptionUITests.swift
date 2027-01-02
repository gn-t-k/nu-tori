import XCTest

@MainActor
final class SendCapturedMealWithCaptionUITests: XCTestCase {
    private var app = XCUIApplication()

    override func setUp() async throws {
        try await super.setUp()
        continueAfterFailure = false
        app = .launched(
            account: .signedIn, api: .mealEstimation, healthLatestKilograms: nil,
            timeZone: "Asia/Tokyo")
        XCTAssertTrue(app.addMealButton.waitForExistence(timeout: 5))
    }

    func test_撮った写真に文を添えて送ると自分のメッセージの下に食事が付くこと() {
        XCTAssertTrue(app.chooseFromAddMealMenu("写真を撮る"))
        let shutter = app.buttons["camera-shutter"]
        XCTAssertTrue(shutter.waitForExistence(timeout: 5))
        XCTAssertTrue(waitUntilHittable(shutter))
        XCTAssertTrue(app.composerField.isHittable)
        attachScreenshot(of: app, named: "入力欄の下に出たカメラ")

        let grabber = app.descendants(matching: .any)["camera-grabber"]
        grabber.tap()
        XCTAssertTrue(waitUntil(grabber, matches: "value == %@", "広げている"))
        XCTAssertTrue(app.buttons["camera-close"].isHittable)
        XCTAssertTrue(shutter.isHittable)
        attachScreenshot(of: app, named: "広げたカメラ")

        shutter.tap()
        XCTAssertTrue(app.buttons["camera-use"].waitForExistence(timeout: 10))
        let photo = app.descendants(matching: .any)["camera-reviewed-photo"]
        XCTAssertTrue(photo.waitForExistence(timeout: 5))
        XCTAssertGreaterThan(photo.frame.width, photo.frame.height)
        XCTAssertGreaterThanOrEqual(photo.frame.minX, app.frame.minX)
        XCTAssertLessThanOrEqual(photo.frame.maxX, app.frame.maxX)
        attachScreenshot(of: app, named: "撮った写真の確かめ")

        XCTAssertTrue(app.usePhoto())
        XCTAssertTrue(app.keyboards.firstMatch.waitForExistence(timeout: 5))
        XCTAssertTrue(app.buttons["composer-send"].isEnabled)
        app.composerField.typeText("ご飯は大盛り")
        attachScreenshot(of: app, named: "入力欄に載った写真と添えた文")

        app.buttons["composer-send"].tap()
        let card = app.buttons["meal-card"]
        XCTAssertTrue(card.waitForExistence(timeout: 10))
        XCTAssertTrue(waitUntil(card, matches: "label CONTAINS %@", "親子丼"))
        XCTAssertTrue(app.element("sent-text-bubble", containing: "ご飯は大盛り").exists)
        XCTAssertFalse(card.label.contains("ご飯は大盛り"))
        XCTAssertFalse(app.buttons["resend-as-conversation"].exists)
        XCTAssertFalse(app.composerPhotos.firstMatch.exists)
        XCTAssertTrue(waitUntil(app.composerField, matches: "value == %@", "食べたものを書く、AI に聞く"))
        attachScreenshot(of: app, named: "自分のメッセージの下に付いた食事")

        dragTimelineDown()
        XCTAssertTrue(app.keyboards.firstMatch.waitForNonExistence(timeout: 5))
        XCTAssertTrue(waitUntilHittable(card))
        card.tap()
        XCTAssertTrue(app.navigationBars["食事"].waitForExistence(timeout: 5))
        attachScreenshot(of: app, named: "文を添えて記録した食事の画面")
    }

    func test_広げたカメラを閉じるボタンで閉じられること() {
        XCTAssertTrue(app.chooseFromAddMealMenu("写真を撮る"))
        XCTAssertTrue(waitUntilHittable(app.buttons["camera-shutter"]))
        let grabber = app.descendants(matching: .any)["camera-grabber"]
        grabber.tap()
        XCTAssertTrue(waitUntil(grabber, matches: "value == %@", "広げている"))
        let close = app.buttons["camera-close"]
        XCTAssertTrue(waitUntilHittable(close))
        close.tap()
        XCTAssertTrue(close.waitForNonExistence(timeout: 5))
        XCTAssertTrue(waitUntilHittable(app.composerField))
        attachScreenshot(of: app, named: "広げたカメラを閉じたあとのタイムライン")
    }

    private func dragTimelineDown() {
        app.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.32)).press(
            forDuration: 0.1,
            thenDragTo: app.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.45)))
    }
}
