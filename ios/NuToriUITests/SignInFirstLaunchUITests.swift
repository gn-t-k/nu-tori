import XCTest

@MainActor
final class SignInFirstLaunchUITests: XCTestCase {
    private var app = XCUIApplication()

    override func setUp() async throws {
        try await super.setUp()
        continueAfterFailure = false
        app = .launched(account: "signed-out", healthLatestKilograms: nil, timeZone: nil)
    }

    func test_何が分かるアプリかの説明と同意のカードとAppleのボタンが出ること() {
        XCTAssertTrue(app.buttons["appleSignInButton"].waitForExistence(timeout: 5))
        XCTAssertTrue(app.staticTexts["今日あとどれだけ\n食べていいか、分かる。"].exists)
        XCTAssertTrue(app.staticTexts["食事を写真か文章で送ると、\nカロリーと栄養が出ます。"].exists)
        XCTAssertTrue(app.staticTexts["続ける前に"].exists)
        XCTAssertTrue(app.staticText(containing: "続けると、これらに同意したことになります。").exists)
        XCTAssertTrue(app.links["利用規約"].exists)
        XCTAssertTrue(app.links["プライバシーポリシー"].exists)
        XCTAssertFalse(app.otherElements["timeline"].exists)
        attachScreenshot(of: app, named: "サインインの画面")
    }

    func test_サインインするとタイムラインに置き換わり戻れないこと() {
        app.buttons["appleSignInButton"].tap()

        XCTAssertTrue(app.otherElements["timeline"].waitForExistence(timeout: 5))
        XCTAssertFalse(app.otherElements["signIn"].exists)
        XCTAssertFalse(app.navigationBars.buttons["戻る"].exists)
        XCTAssertTrue(app.buttons["アカウント"].exists)
        attachScreenshot(of: app, named: "サインインのあとのタイムライン")
    }
}
