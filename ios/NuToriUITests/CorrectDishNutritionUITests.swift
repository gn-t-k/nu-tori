import XCTest

@MainActor
final class CorrectDishNutritionUITests: XCTestCase {
    private var app = XCUIApplication()

    override func setUp() async throws {
        try await super.setUp()
        continueAfterFailure = false
        app = .launched(
            account: "signed-in", api: "meal-ingredient-edit", healthLatestKilograms: nil,
            pickedPhotos: UITestPickedPhotos(source: .solidColors(count: 1)),
            now: .morningBeforeNotice,
            timeZone: "Asia/Tokyo")
        XCTAssertTrue(app.addMealButton.waitForExistence(timeout: 5))
        openOyakodon()
    }

    func test_料理の栄養を数字で入れると材料が1つにまとまり入力の印が出ること() {
        let enterNutrition = app.buttons["dish-enter-nutrition"]
        XCTAssertTrue(app.scrollUntilExists(enterNutrition))
        enterNutrition.tap()
        XCTAssertTrue(app.navigationBars["栄養"].waitForExistence(timeout: 5))
        let energy = app.textFields["nutrient-energy_kcal"]
        XCTAssertTrue(energy.waitForExistence(timeout: 5))
        XCTAssertEqual(energy.value as? String, "464")
        attachScreenshot(of: app, named: "栄養のシート")

        energy.replaceText(with: "720", length: 3)
        app.buttons["完了"].firstMatch.tap()
        app.navigationBars["栄養"].buttons["保存"].tap()
        XCTAssertTrue(app.navigationBars["栄養"].waitForNonExistence(timeout: 5))
        XCTAssertTrue(app.staticTexts["鶏もも肉"].waitForNonExistence(timeout: 5))
        app.swipeDown()
        let badges = app.staticTexts.matching(identifier: "entered-badge")
        XCTAssertTrue(badges.firstMatch.waitForExistence(timeout: 5))
        XCTAssertEqual(badges.count, 1)
        XCTAssertEqual(badges.firstMatch.label, "入力")
        attachScreenshot(of: app, named: "栄養を数字で入れた料理の画面")
    }

    func test_材料を消し栄養つきと推定を待つ材料を足せること() {
        app.cells.containing(.staticText, identifier: "ご飯").firstMatch.swipeLeft()
        app.buttons["削除"].firstMatch.tap()
        XCTAssertTrue(app.staticTexts["ご飯"].waitForNonExistence(timeout: 5))

        openAdditionSheet()
        attachScreenshot(of: app, named: "材料を足すシート（オフ）")
        app.switches["ingredient-addition-enters-nutrients"].tapSwitch()
        type("味付け卵\n", into: "ingredient-addition-name")
        type("1個\n", into: "ingredient-addition-amount")
        let energy = app.textFields["nutrient-energy_kcal"]
        XCTAssertTrue(app.scrollUntilExists(energy))
        energy.tap()
        energy.typeText("80")
        app.buttons["完了"].firstMatch.tap()
        attachScreenshot(of: app, named: "材料を足すシート（オン）")
        saveAddition()
        XCTAssertTrue(app.staticTexts["味付け卵"].waitForExistence(timeout: 5))
        XCTAssertTrue(app.staticTexts["entered-badge"].exists)
        attachScreenshot(of: app, named: "入力の印のある料理の画面")

        openAdditionSheet()
        type("焼きのり\n", into: "ingredient-addition-name")
        saveAddition()
        XCTAssertTrue(
            app.element("dish-adding-ingredient", containing: "焼きのり").waitForExistence(timeout: 5))
        XCTAssertTrue(
            app.element("dish-adding-ingredient", containing: "推定しています…")
                .waitForExistence(timeout: 10))
        XCTAssertFalse(app.buttons["dish-add-ingredient"].exists)
        XCTAssertFalse(app.buttons["dish-enter-nutrition"].exists)
        attachScreenshot(of: app, named: "足した材料の推定を待つ料理の画面")
    }

    private func openOyakodon() {
        XCTAssertTrue(app.chooseFromAddMealMenu("写真を選ぶ"))
        let card = app.buttons["meal-card"]
        XCTAssertTrue(card.waitForExistence(timeout: 10))
        XCTAssertTrue(waitUntil(card, matches: "label CONTAINS %@", "親子丼"))
        card.tap()
        XCTAssertTrue(app.navigationBars["食事"].waitForExistence(timeout: 5))
        let oyakodon = app.mealDish(named: "親子丼")
        XCTAssertTrue(oyakodon.waitForExistence(timeout: 5))
        oyakodon.tap()
        XCTAssertTrue(app.navigationBars["親子丼"].waitForExistence(timeout: 5))
    }

    private func openAdditionSheet() {
        let add = app.buttons["dish-add-ingredient"]
        XCTAssertTrue(app.scrollUntilExists(add))
        add.tap()
        XCTAssertTrue(app.navigationBars["材料を足す"].waitForExistence(timeout: 5))
    }

    private func type(_ text: String, into identifier: String) {
        let field = app.textFields[identifier]
        XCTAssertTrue(field.waitForExistence(timeout: 5))
        field.tap()
        field.typeText(text)
    }

    private func saveAddition() {
        app.navigationBars["材料を足す"].buttons["保存"].tap()
        XCTAssertTrue(app.navigationBars["材料を足す"].waitForNonExistence(timeout: 5))
    }
}
