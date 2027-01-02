import XCTest

@MainActor
final class ShowUnknownMacrosInTodayIntakeUITests: XCTestCase {
    private var app = XCUIApplication()

    override func setUp() async throws {
        try await super.setUp()
        continueAfterFailure = false
        app = .launched(
            account: .signedIn, api: .listingSampleBeforeDinner, healthLatestKilograms: nil,
            now: .listingSampleWednesdayBeforeDinner, cacheHoldsRecords: true,
            timeZone: "Asia/Tokyo")
        XCTAssertTrue(app.buttons["today-intake"].waitForExistence(timeout: 10))
    }

    func test_今日の料理の栄養をkcalだけにしても残りは変わらず不明の分が出ること() {
        openTodaysCurry()
        clearMacros()
        app.tapBack(from: "カレーライス")
        XCTAssertTrue(app.navigationBars["食事"].waitForExistence(timeout: 5))
        app.tapBack(from: "食事")

        let intake = app.buttons["today-intake"]
        XCTAssertTrue(waitUntilHittable(intake))
        XCTAssertTrue(waitUntil(intake, matches: "label CONTAINS %@", "あと 681 kcal"))
        XCTAssertTrue(waitUntil(intake, matches: "label CONTAINS %@", "P・F・C が不明 655 kcal"))
        XCTAssertTrue(app.openEatenSheet())
        XCTAssertTrue(
            waitUntil(
                app.buttons["eaten-today"], matches: "label CONTAINS %@",
                "たんぱく質・脂質・炭水化物の分からない分が 655 kcal"))
        attachScreenshot(of: app, named: "P・F・C の分からない料理がある今日の残り")
    }

    private func openTodaysCurry() {
        let card = app.otherElements["day-section-2026-01-21"].buttons.matching(
            NSPredicate(format: "identifier == %@ AND label CONTAINS %@", "meal-card", "カレーライス")
        ).firstMatch
        XCTAssertTrue(card.waitForExistence(timeout: 10))
        card.tap()
        XCTAssertTrue(app.navigationBars["食事"].waitForExistence(timeout: 5))
        let curry = app.mealDish(named: "カレーライス")
        XCTAssertTrue(curry.waitForExistence(timeout: 5))
        curry.tap()
        XCTAssertTrue(app.navigationBars["カレーライス"].waitForExistence(timeout: 5))
    }

    private func clearMacros() {
        let enterNutrition = app.buttons["dish-enter-nutrition"]
        XCTAssertTrue(app.scrollUntilExists(enterNutrition))
        enterNutrition.tap()
        let sheet = app.navigationBars["栄養"]
        XCTAssertTrue(sheet.waitForExistence(timeout: 5))
        for nutrient in ["protein_g", "fat_g", "carbohydrate_g"] {
            app.textFields["nutrient-\(nutrient)"].clearText(length: 4)
            app.buttons["完了"].firstMatch.tap()
        }
        attachScreenshot(of: app, named: "P・F・C を空にした栄養のシート")
        sheet.buttons["保存"].tap()
        XCTAssertTrue(sheet.waitForNonExistence(timeout: 5))
        app.swipeDown()
        XCTAssertTrue(app.staticTexts["entered-badge"].waitForExistence(timeout: 5))
    }
}
