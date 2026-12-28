import XCTest

@MainActor
final class ListingPreviewVideo: XCTestCase {
    func test_写真を送ってから日のまとめまでを順に見せること() {
        let app = ListingScene.photoEstimated.launch()
        defer { app.terminate() }
        XCTAssertTrue(ListingScene.waitForTodaysWeight(app))
        Self.show(2)

        XCTAssertTrue(app.pickPhotos())
        Self.show(1.5)
        XCTAssertTrue(app.sendPickedPhotos())
        let card = ListingScene.todaysPhotoMealCard(app)
        XCTAssertTrue(Self.wait(for: "カレーライス", in: card))
        Self.show(2.5)

        card.tap()
        XCTAssertTrue(app.navigationBars["食事"].waitForExistence(timeout: 5))
        let dish = app.mealDish(named: "カレーライス")
        XCTAssertTrue(dish.waitForExistence(timeout: 5))
        Self.show(2.5)

        dish.tap()
        XCTAssertTrue(app.navigationBars["カレーライス"].waitForExistence(timeout: 5))
        XCTAssertTrue(
            app.textFields["dish-ingredient-quantity"].firstMatch.waitForExistence(timeout: 5))
        Self.show(3)

        app.tapBack(from: "カレーライス")
        XCTAssertTrue(app.navigationBars["食事"].waitForExistence(timeout: 5))
        app.tapBack(from: "食事")
        XCTAssertTrue(app.navigationBars["食事"].waitForNonExistence(timeout: 5))
        Self.show(1)
        let ring = app.buttons["ring-2026-01-21"]
        XCTAssertTrue(ring.waitForExistence(timeout: 5))
        ring.tap()
        XCTAssertTrue(app.otherElements["day-summary"].waitForExistence(timeout: 5))
        XCTAssertTrue(app.descendants(matching: .any)["day-food"].waitForExistence(timeout: 5))
        Self.show(4)
    }

    func test_目標の3つの案を順に見せること() {
        let app = ListingScene.goalProposals.launch()
        defer { app.terminate() }
        let start = app.buttons["goal-setup-start"]
        XCTAssertTrue(app.staticText(containing: "78.1 kg").waitForExistence(timeout: 10))
        XCTAssertTrue(app.scrollUntilExists(start))
        Self.show(1.5)
        start.tap()
        let lose = app.buttons["goal-setup-direction-lose"]
        XCTAssertTrue(lose.waitForExistence(timeout: 5))
        Self.show(1)
        lose.tap()
        let next = app.buttons["goal-setup-next"]
        XCTAssertTrue(next.waitForExistence(timeout: 5))
        Self.show(1)
        next.tap()
        let standard = app.buttons["goal-setup-proposal-standard"]
        XCTAssertTrue(standard.waitForExistence(timeout: 10))
        Self.show(2)
        app.buttons["goal-setup-proposal-gentle"].tap()
        Self.show(1.5)
        standard.tap()
        Self.show(1.5)
        app.buttons["goal-setup-proposal-start"].tap()
        Self.show(4)
    }

    func test_栄養成分表示を写した食事とひとことを順に見せること() {
        let app = ListingScene.nutritionLabel.launch()
        defer { app.terminate() }
        XCTAssertTrue(ListingScene.waitForTodaysWeight(app))
        Self.show(1)
        XCTAssertTrue(app.pickPhotos())
        Self.show(1.5)
        XCTAssertTrue(app.sendPickedPhotos())
        let card = ListingScene.todaysPhotoMealCard(app)
        XCTAssertTrue(Self.wait(for: "おにぎり", in: card))
        let feedback = app.element("meal-feedback", containing: "夜はしっかりめ")
        XCTAssertTrue(feedback.waitForExistence(timeout: 30))
        Self.show(3)

        let energy = app.buttons["meal-feedback-answer-energy"]
        XCTAssertTrue(energy.waitForExistence(timeout: 5))
        energy.tap()
        XCTAssertTrue(
            app.element("meal-feedback-answered", containing: "知りたいことに合わせて出します")
                .waitForExistence(timeout: 5))
        Self.show(3)

        card.tap()
        XCTAssertTrue(app.navigationBars["食事"].waitForExistence(timeout: 5))
        let dish = app.mealDish(named: "おにぎり")
        XCTAssertTrue(dish.waitForExistence(timeout: 5))
        Self.show(2.5)
        dish.tap()
        XCTAssertTrue(app.staticTexts["nutrition-label-badge"].waitForExistence(timeout: 5))
        Self.show(3)
    }

    func test_体重で変わった食べる量を順に見せること() {
        let app = ListingScene.stepGuide.launch()
        defer { app.terminate() }
        XCTAssertTrue(ListingScene.stepGuide.prepare(app))
        Self.show(4)
        app.buttons["goal-link"].tap()
        XCTAssertTrue(app.navigationBars["目標"].waitForExistence(timeout: 5))
        Self.show(4)
    }

    private static func wait(for text: String, in card: XCUIElement) -> Bool {
        let shown = XCTNSPredicateExpectation(
            predicate: NSPredicate(format: "label CONTAINS %@", text), object: card)
        return XCTWaiter().wait(for: [shown], timeout: 30) == .completed
    }

    private static func show(_ seconds: TimeInterval) {
        Thread.sleep(forTimeInterval: seconds)
    }
}
