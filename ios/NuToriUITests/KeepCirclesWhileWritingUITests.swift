import XCTest

@MainActor
final class KeepCirclesWhileWritingUITests: XCTestCase {
    private var app = XCUIApplication()

    override func setUp() async throws {
        try await super.setUp()
        continueAfterFailure = false
        app = .launched(
            account: .signedIn, api: .online, healthLatestKilograms: nil, timeZone: nil)
        XCTAssertTrue(app.buttons["composer-weight"].waitForExistence(timeout: 5))
    }

    func test_書いているあいだも食事を追加と体重を記録の丸が残ること() {
        app.composerField.tap()
        XCTAssertTrue(app.keyboards.firstMatch.waitForExistence(timeout: 5))
        XCTAssertTrue(app.buttons["composer-weight"].isHittable)
        XCTAssertTrue(app.addMealButton.isHittable)
        app.composerField.typeText("散歩した")
        XCTAssertTrue(app.buttons["composer-weight"].isHittable)
        XCTAssertTrue(app.addMealButton.isHittable)
        attachScreenshot(of: app, named: "書いているあいだの入力欄")
    }

    func test_開いたときも書いているあいだも書く欄が横幅いっぱいに広がり丸と送るがその下に並ぶこと() {
        assertFieldIsWideAboveCircles()
        attachScreenshot(of: app, named: "開いたときの入力欄")

        app.composerField.tap()
        XCTAssertTrue(app.keyboards.firstMatch.waitForExistence(timeout: 5))
        assertFieldIsWideAboveCircles()

        app.composerField.typeText(
            "昨日の夜は外食で食べすぎたので、今日は控えめにしたい。昼はコンビニでおにぎり2個とサラダチキンにしようと思うけど、夜は何を食べたら目安に収まる？")
        let send = app.buttons["composer-send"]
        XCTAssertTrue(waitUntilHittable(send))
        assertFieldIsWideAboveCircles()
        XCTAssertEqual(send.frame.midY, app.addMealButton.frame.midY, accuracy: 1)
        XCTAssertEqual(send.frame.width, app.addMealButton.frame.width, accuracy: 1)
        attachScreenshot(of: app, named: "長い文を書いた入力欄")
    }

    func test_書く欄のすぐ上の余白を押してもキーボードが出ること() {
        XCTAssertFalse(app.keyboards.firstMatch.exists)
        app.composerField.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0))
            .withOffset(CGVector(dx: 0, dy: -6)).tap()
        XCTAssertTrue(app.keyboards.firstMatch.waitForExistence(timeout: 5))
        attachScreenshot(of: app, named: "余白を押して書き始めた入力欄")
    }

    private func assertFieldIsWideAboveCircles() {
        let field = app.composerField.frame
        XCTAssertGreaterThan(field.width, app.windows.firstMatch.frame.width * 0.75)
        XCTAssertGreaterThanOrEqual(app.addMealButton.frame.minY, field.maxY)
        XCTAssertGreaterThanOrEqual(app.buttons["composer-weight"].frame.minY, field.maxY)
    }
}
