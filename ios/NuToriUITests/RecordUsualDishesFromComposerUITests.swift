import XCTest

@MainActor
final class RecordUsualDishesFromComposerUITests: XCTestCase {
    private var app = XCUIApplication()

    override func setUp() async throws {
        try await super.setUp()
        continueAfterFailure = false
        app = .launched(
            account: .signedIn, api: .usualDishes, healthLatestKilograms: nil,
            timeZone: "Asia/Tokyo")
        XCTAssertTrue(app.composerField.waitForExistence(timeout: 5))
    }

    func test_入力欄の候補から2品を載せて送ると1つの食事のカードが出ること() {
        let proteinKilocalories = 120
        let onigiriKilocalories = 150
        let protein = app.usualDishSuggestion("プロテイン")
        XCTAssertFalse(protein.exists)
        app.composerField.tap()
        XCTAssertTrue(app.keyboards.firstMatch.waitForExistence(timeout: 5))
        XCTAssertTrue(protein.waitForExistence(timeout: 5))
        XCTAssertEqual(protein.frame.midY, app.addMealButton.frame.midY, accuracy: 1)
        XCTAssertGreaterThanOrEqual(protein.frame.minX, app.addMealButton.frame.maxX)
        attachScreenshot(of: app, named: "書く欄を押して出たいつもの料理の候補")

        app.composerField.typeText("さけ")
        let onigiri = app.usualDishSuggestion("鮭のおにぎり")
        XCTAssertTrue(protein.waitForNonExistence(timeout: 5))
        XCTAssertTrue(onigiri.exists)
        attachScreenshot(of: app, named: "読みで絞った候補")

        onigiri.tap()
        XCTAssertTrue(app.attachedUsualDish("鮭のおにぎり").waitForExistence(timeout: 5))
        // 空の書く欄は、値として欄の案内の文を返す
        XCTAssertTrue(waitUntil(app.composerField, matches: "value == %@", "食べたものを書く、AI に聞く"))
        XCTAssertTrue(app.keyboards.firstMatch.exists)
        XCTAssertFalse(onigiri.exists)

        app.usualDishSuggestion("バナナ").tap()
        let banana = app.attachedUsualDish("バナナ")
        XCTAssertTrue(banana.waitForExistence(timeout: 5))
        app.buttons["バナナを外す"].tap()
        XCTAssertTrue(banana.waitForNonExistence(timeout: 5))

        protein.tap()
        XCTAssertTrue(app.attachedUsualDish("プロテイン").waitForExistence(timeout: 5))
        XCTAssertTrue(
            waitUntil(
                app.buttons["today-intake"], matches: "label CONTAINS %@",
                "+\(proteinKilocalories + onigiriKilocalories) kcal"))
        attachScreenshot(of: app, named: "2品を載せた入力欄")

        app.buttons["composer-send"].tap()
        XCTAssertTrue(
            app.mealCard(containingAll: [
                "プロテイン", "鮭のおにぎり", "\(proteinKilocalories + onigiriKilocalories) kcal",
            ])
            .waitForExistence(timeout: 5))
        XCTAssertTrue(app.attachedUsualDish("プロテイン").waitForNonExistence(timeout: 5))
        XCTAssertFalse(app.buttons["composer-send"].exists)
        attachScreenshot(of: app, named: "候補から記録した食事のカード")
    }
}
