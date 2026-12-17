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

    func test_いちばん大きな文字でも2つの丸が1行で画面に収まりメニューからいつもの料理のシートが開くこと() {
        let addMeal = app.addMealButton
        let weight = app.buttons["composer-weight"]
        XCTAssertTrue(addMeal.waitForExistence(timeout: 10))
        XCTAssertTrue(weight.waitForExistence(timeout: 5))
        XCTAssertEqual(weight.frame.midY, addMeal.frame.midY, accuracy: 1)
        let insideSideMargins = app.windows.firstMatch.frame.insetBy(dx: 16 - 1, dy: 0)
        XCTAssertTrue(insideSideMargins.contains(addMeal.frame))
        XCTAssertTrue(insideSideMargins.contains(weight.frame))
        attachScreenshot(of: app, named: "いちばん大きな文字の入力欄")
        XCTAssertTrue(app.openUsualDishesSheet())
    }
}
