import XCTest

@MainActor
final class FollowTimelineEndAfterPickedPhotosInRowUITests: XCTestCase {
    private var app = XCUIApplication()

    override func setUp() async throws {
        try await super.setUp()
        continueAfterFailure = false
        app = .launched(
            account: "signed-in", api: "meal-estimation", healthLatestKilograms: nil,
            pickedPhotos: UITestPickedPhotos(source: .solidColors(count: 1)),
            now: .morningBeforeNotice,
            timeZone: "Asia/Tokyo")
        XCTAssertTrue(app.buttons["composer-photos"].waitForExistence(timeout: 5))
    }

    func test_一番下を見たまま写真を続けて選ぶと足した食事のカードが入力欄の上に見えること() async throws {
        for index in 0..<Self.mealsOverflowingScreen {
            let photos = app.buttons["composer-photos"]
            photos.tap()

            let added = mealCards.element(boundBy: index)
            XCTAssertTrue(added.waitForExistence(timeout: 10))
            let shown = try await waitUntil(added, isAbove: photos)
            attachScreenshot(of: app, named: "\(index + 1)枚目を足したタイムライン")
            XCTAssertTrue(shown, "\(index + 1)枚目のカードが入力欄の下に隠れている")
        }
    }

    private static let mealsOverflowingScreen = 5

    private var mealCards: XCUIElementQuery {
        app.buttons.matching(identifier: "meal-card")
    }
}
