import XCTest

/// LP の動画に使う録画のために、見本の場面（`ListingScene.photoEstimated`）を順に操作する。
/// 写真を送る → 推定が届く → 食事の画面 → 材料と量の画面 → 今日の日のまとめ、の流れ。
///
/// ふつうの UI テストの回（`scripts/check ios-ui-test`）には入れず、`scripts/check ios-preview-video` だけが回す。
/// 録画は `scripts/check ios-preview-video` がシミュレーターの画面を外から撮るので、ここは操作と、見せる長さの待ちだけを書く
@MainActor
final class ListingPreviewVideo: XCTestCase {
    func test_写真を送ってから日のまとめまでを順に見せること() {
        let app = ListingScene.photoEstimated.launch()
        defer { app.terminate() }
        XCTAssertTrue(ListingScene.waitForTodaysWeight(app))
        Self.show(2)

        app.buttons["composer-photos"].tap()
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

        // 今日（1月21日）の丸。送ったカレーライスだけが今日の食事で、1日の目安の残りが出る
        let ring = app.buttons["ring-2026-01-21"]
        XCTAssertTrue(ring.waitForExistence(timeout: 5))
        ring.tap()
        XCTAssertTrue(app.otherElements["day-summary"].waitForExistence(timeout: 5))
        XCTAssertTrue(app.descendants(matching: .any)["day-food"].waitForExistence(timeout: 5))
        Self.show(4)
    }

    /// 見る人が画面を読めるよう、その画面のまま止まる
    private static func show(_ seconds: TimeInterval) {
        Thread.sleep(forTimeInterval: seconds)
    }
}
