import XCTest

@MainActor
final class OpenUsualDishesAtLargestTextUITests: XCTestCase {
    private var app = XCUIApplication()

    override func setUp() async throws {
        try await super.setUp()
        continueAfterFailure = false
        app = .launched(
            account: "signed-in", api: "usual-dishes", healthLatestKilograms: nil,
            timeZone: "Asia/Tokyo", textSize: .accessibility5)
    }

    func test_いちばん大きな文字でも4つの丸が1行で画面に収まり押すといつもの料理のシートが開くこと() {
        let usualDishes = app.buttons["composer-usual-dishes"]
        XCTAssertTrue(usualDishes.waitForExistence(timeout: 10))
        let insideSideMargins = app.windows.firstMatch.frame.insetBy(dx: 16 - 1, dy: 0)
        for id in ["composer-capture", "composer-photos", "composer-weight"] {
            let circle = app.buttons[id]
            XCTAssertEqual(circle.frame.midY, usualDishes.frame.midY, accuracy: 1, id)
            XCTAssertTrue(insideSideMargins.contains(circle.frame), id)
        }
        XCTAssertTrue(insideSideMargins.contains(usualDishes.frame))
        attachScreenshot(of: app, named: "いちばん大きな文字の入力欄")
        usualDishes.tap()
        XCTAssertTrue(app.navigationBars["いつもの料理"].waitForExistence(timeout: 5))
    }
}
