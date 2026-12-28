import XCTest

@MainActor
final class ListingPreviewVideo: XCTestCase {
    func test_写真を送ってから日のまとめまでを順に見せること() {
        let app = ListingScene.photoEstimated.launch()
        defer { app.terminate() }
        XCTAssertTrue(ListingScene.waitForTodaysWeight(app))
        Self.show(2)

        XCTAssertTrue(app.pickPhotos())
        Self.show(1)
        XCTAssertTrue(app.sendPickedPhotos())
        let card = ListingScene.todaysPhotoMealCard(app)
        let estimated = XCTNSPredicateExpectation(
            predicate: NSPredicate(format: "label CONTAINS %@", "カレーライス"), object: card)
        XCTAssertEqual(XCTWaiter().wait(for: [estimated], timeout: 30), .completed)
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
        let intake = app.buttons["today-intake"]
        XCTAssertTrue(intake.waitForExistence(timeout: 5))
        intake.tap()
        XCTAssertTrue(app.otherElements["day-summary"].waitForExistence(timeout: 5))
        XCTAssertTrue(app.descendants(matching: .any)["day-food"].waitForExistence(timeout: 5))
        Self.show(4)
    }
    private static func show(_ seconds: TimeInterval) {
        Thread.sleep(forTimeInterval: seconds)
    }
}
