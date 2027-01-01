import XCTest

@MainActor
final class FollowTimelineEndAfterPickedPhotosInRowUITests: XCTestCase {
    private var app = XCUIApplication()

    override func setUp() async throws {
        try await super.setUp()
        continueAfterFailure = false
        app = .launched(
            account: .signedIn, api: .mealEstimation, healthLatestKilograms: nil,
            pickedPhotos: UITestLaunchValues.PickedPhotos(source: .solidColors(count: 1)),
            now: .morningBeforeNotice,
            timeZone: "Asia/Tokyo")
        XCTAssertTrue(app.addMealButton.waitForExistence(timeout: 5))
    }

    func test_一番下を見たまま選んだ写真を続けて送ると足した食事のカードが入力欄の上に見えること() async throws {
        for index in 0..<Self.mealsOverflowingScreen {
            XCTAssertTrue(app.recordPickedPhotos())

            let added = mealCards.element(boundBy: index)
            XCTAssertTrue(added.waitForExistence(timeout: 10))
            let shown = try await waitUntil(added, isAbove: app.composerField)
            attachScreenshot(of: app, named: "\(index + 1)枚目を足したタイムライン")
            XCTAssertTrue(shown, "\(index + 1)枚目のカードが入力欄の下に隠れている")
        }
    }

    private static let mealsOverflowingScreen = 5

    private var mealCards: XCUIElementQuery {
        app.buttons.matching(identifier: "meal-card")
    }
}
