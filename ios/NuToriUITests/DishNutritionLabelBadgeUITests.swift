import XCTest

@MainActor
final class DishNutritionLabelBadgeUITests: XCTestCase {
    private var app = XCUIApplication()

    override func setUp() async throws {
        try await super.setUp()
        continueAfterFailure = false
        app = .launched(
            account: .signedIn, api: .mealNutritionLabel, healthLatestKilograms: nil,
            pickedPhotos: UITestLaunchValues.PickedPhotos(source: .solidColors(count: 1)),
            now: .morningBeforeNotice,
            timeZone: "Asia/Tokyo")
        XCTAssertTrue(app.addMealButton.waitForExistence(timeout: 5))
    }

    func test_料理の画面で栄養成分表示とお店の値の材料に公表値の印と出どころが出ること() {
        XCTAssertTrue(app.recordPickedPhotos())
        let card = app.buttons["meal-card"]
        XCTAssertTrue(card.waitForExistence(timeout: 10))
        XCTAssertTrue(waitUntil(card, matches: "label CONTAINS %@", "カレーライス"))
        // タイムラインのカードには、印が増えない。食事の画面から戻ると書く欄のキーボードがカードを覆うことがあるので、潜る前に見る
        XCTAssertFalse(app.staticTexts["published-badge"].exists)
        card.tap()
        XCTAssertTrue(app.navigationBars["食事"].waitForExistence(timeout: 5))
        let curry = app.mealDish(named: "カレーライス")
        XCTAssertTrue(curry.waitForExistence(timeout: 5))
        XCTAssertFalse(app.staticTexts["published-badge"].exists)
        attachScreenshot(of: app, named: "栄養成分表示の材料を持つ料理の食事の画面")

        curry.tap()
        XCTAssertTrue(app.navigationBars["カレーライス"].waitForExistence(timeout: 5))
        let retortCurry = app.staticTexts["レトルトカレー"]
        let rice = app.staticTexts["ご飯"]
        XCTAssertTrue(retortCurry.waitForExistence(timeout: 5))
        XCTAssertTrue(rice.exists)
        let badges = app.staticTexts.matching(identifier: "published-badge")
        XCTAssertEqual(badges.count, 1)
        let badge = badges.firstMatch
        XCTAssertEqual(badge.label, "公表値")
        XCTAssertEqual(badge.frame.midY, retortCurry.frame.midY, accuracy: 4)
        XCTAssertGreaterThan(abs(badge.frame.midY - rice.frame.midY), 4)
        attachScreenshot(of: app, named: "栄養成分表示の値を使った料理の画面")
        XCTAssertEqual(app.staticTexts["published-source"].label, "パッケージの栄養成分表示")

        app.navigationBars["カレーライス"].buttons.firstMatch.tap()
        let beefBowl = app.mealDish(named: "牛丼 並盛（見本の牛丼店）")
        XCTAssertTrue(beefBowl.waitForExistence(timeout: 5))
        beefBowl.tap()
        XCTAssertTrue(app.staticTexts["published-badge"].waitForExistence(timeout: 5))
        XCTAssertTrue(app.links["見本の牛丼店の公表値（12月20日に確認）"].exists)
        attachScreenshot(of: app, named: "お店の公表値を使った料理の画面")
    }
}
