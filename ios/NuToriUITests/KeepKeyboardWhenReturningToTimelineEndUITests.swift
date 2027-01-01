import XCTest

@MainActor
final class KeepKeyboardWhenReturningToTimelineEndUITests: XCTestCase {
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
        for index in 0..<Self.mealsFillingScreen {
            XCTAssertTrue(app.recordPickedPhotos())
            XCTAssertTrue(mealCards.element(boundBy: index).waitForExistence(timeout: 10))
        }
        let newest = mealCards.element(boundBy: Self.mealsFillingScreen - 1)
        XCTAssertTrue(waitUntilHittable(newest))
        app.otherElements["timeline"].swipeDown()
        app.otherElements["timeline"].swipeDown()
        XCTAssertFalse(newest.isHittable)
        app.composerField.tap()
        XCTAssertTrue(app.keyboards.firstMatch.waitForExistence(timeout: 5))
        attachScreenshot(of: app, named: "遡ってキーボードを出したタイムライン")
    }

    func test_キーボードを出したまま選んだ写真を送ると一番下に戻ってもキーボードが残ること() async throws {
        // 画面の外へ流れたカードは要素の木から外れて数えられないので、足されたのを日の区切りの高さで、一番下に戻ったのを日の区切りの下端で見る
        let today = app.otherElements["day-section-2026-10-05"]
        XCTAssertTrue(today.exists)
        let height = today.frame.height
        XCTAssertGreaterThan(today.frame.maxY, app.composerField.frame.minY)
        XCTAssertTrue(app.pickPhotos())
        app.buttons["composer-send"].tap()

        let added = XCTNSPredicateExpectation(
            predicate: NSPredicate { _, _ in
                MainActor.assumeIsolated { today.frame.height > height + Self.cardMinHeight }
            }, object: nil)
        XCTAssertEqual(XCTWaiter().wait(for: [added], timeout: 10), .completed)
        let shown = try await waitUntil(today, isAbove: app.composerField)
        attachScreenshot(of: app, named: "キーボードを出したまま一番下に戻ったタイムライン")
        XCTAssertTrue(shown, "足した食事のカードが入力欄の下に隠れている")
        XCTAssertTrue(app.keyboards.firstMatch.exists)
    }

    private static let mealsFillingScreen = 5
    private static let cardMinHeight: CGFloat = 200

    private var mealCards: XCUIElementQuery {
        app.buttons.matching(identifier: "meal-card")
    }
}
