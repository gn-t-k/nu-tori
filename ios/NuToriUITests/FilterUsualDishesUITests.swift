import XCTest

@MainActor
final class FilterUsualDishesUITests: XCTestCase {
    private var app = XCUIApplication()

    override func setUp() async throws {
        try await super.setUp()
        continueAfterFailure = false
        app = .launched(
            account: "signed-in", api: "usual-dishes", healthLatestKilograms: nil,
            timeZone: "Asia/Tokyo")
        XCTAssertTrue(app.buttons["composer-usual-dishes"].waitForExistence(timeout: 10))
        app.buttons["composer-usual-dishes"].tap()
        XCTAssertTrue(app.navigationBars["いつもの料理"].waitForExistence(timeout: 5))
    }

    // 場面のいつもの料理は 25 件で、20 件目が鶏むね肉のソテー、22 件目が BCAA ドリンク
    func test_名前で絞ると上から20件の外の料理も出て選んだ料理は選んだままであること() {
        XCTAssertFalse(app.keyboards.firstMatch.exists)
        let protein = app.usualDishRow("プロテイン")
        XCTAssertTrue(protein.waitForExistence(timeout: 5))
        protein.tap()
        let record = app.buttons["usual-dishes-record"]
        XCTAssertTrue(waitUntil(record, matches: "label == %@", "記録（1品）"))

        XCTAssertTrue(app.scrollUsualDishesUntilExists(app.usualDishRow("鶏むね肉のソテー")))
        XCTAssertFalse(app.usualDishRow("かぼちゃの煮物").exists)
        XCTAssertFalse(app.usualDishRow("BCAA ドリンク").exists)
        attachScreenshot(of: app, named: "絞る前の一覧の下の端")

        let filter = app.textFields["usual-dishes-filter"]
        filter.tap()
        XCTAssertTrue(app.keyboards.firstMatch.waitForExistence(timeout: 5))
        filter.typeText("bcaa")
        let bcaa = app.usualDishRow("BCAA ドリンク")
        XCTAssertTrue(bcaa.waitForExistence(timeout: 5))
        XCTAssertFalse(protein.exists)
        XCTAssertEqual(record.label, "記録（1品）")
        attachScreenshot(of: app, named: "名前で絞った一覧")

        bcaa.tap()
        XCTAssertTrue(waitUntil(record, matches: "label == %@", "記録（2品）"))
        filter.typeText(String(repeating: XCUIKeyboardKey.delete.rawValue, count: 4))
        XCTAssertTrue(protein.waitForExistence(timeout: 5))
        XCTAssertTrue(protein.isSelected)
        attachScreenshot(of: app, named: "絞るのをやめた一覧")

        record.tap()
        XCTAssertTrue(app.navigationBars["いつもの料理"].waitForNonExistence(timeout: 5))
        XCTAssertTrue(
            app.buttons.matching(identifier: "meal-card").matching(
                NSPredicate(
                    format: "label CONTAINS %@ AND label CONTAINS %@", "プロテイン", "BCAA ドリンク")
            ).firstMatch.waitForExistence(timeout: 5))
    }
}
