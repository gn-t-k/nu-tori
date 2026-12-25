import XCTest

@MainActor
final class OpenWeightEntryFromControlCenterUITests: XCTestCase {
    private var app = XCUIApplication()
    private let springboard = XCUIApplication.springboard

    override func setUp() async throws {
        try await super.setUp()
        continueAfterFailure = false
        app = .launched(
            account: "signed-in", api: "previous-day", healthLatestKilograms: nil, timeZone: nil)
        XCTAssertTrue(app.buttons["composer-weight"].waitForExistence(timeout: 5))
    }

    func test_コントロールセンターに置いた体重を押すと体重の入力が開くこと() async throws {
        XCUIDevice.shared.press(.home)
        XCTAssertTrue(springboard.wait(for: .runningForeground, timeout: 5))
        openControlCenter()
        let addControl = element(labeled: ["コントロールを追加", "Add a Control"])
        startEditingControlCenter(until: addControl)
        addControl.tap()
        let search = springboard.searchFields.firstMatch
        XCTAssertTrue(search.waitForExistence(timeout: 10), springboard.debugDescription)
        search.tap()
        search.typeText("nu-tori")
        let weight = element(labeled: ["体重"])
        XCTAssertTrue(weight.waitForExistence(timeout: 10), springboard.debugDescription)
        XCTAssertTrue(element(labeled: ["撮る"]).exists, springboard.debugDescription)
        // 選ぶ画面はアイコンを名前より遅れて描き、描き終えたかを要素から読めない
        try await Task.sleep(for: .seconds(3))
        attachScreenshot(of: springboard, named: "コントロールを選ぶ画面の撮ると体重")
        weight.tap()
        XCTAssertTrue(addControl.waitForExistence(timeout: 10), springboard.debugDescription)
        let emptySpotBelowControls = CGVector(dx: 0.5, dy: 0.95)
        springboard.coordinate(withNormalizedOffset: emptySpotBelowControls).tap()
        XCTAssertTrue(
            addControl.waitForNonExistence(timeout: 10), springboard.debugDescription)
        XCTAssertTrue(waitUntilHittable(weight), springboard.debugDescription)
        attachScreenshot(of: springboard, named: "コントロールセンターに置いた体重")
        weight.tap()
        XCTAssertTrue(app.otherElements["weight-entry-sheet"].waitForExistence(timeout: 10))
        attachScreenshot(of: app, named: "コントロールの体重から開いた入力")
    }

    private func openControlCenter() {
        springboard.coordinate(withNormalizedOffset: CGVector(dx: 0.92, dy: 0.005))
            .press(
                forDuration: 0.05,
                thenDragTo: springboard.coordinate(
                    withNormalizedOffset: CGVector(dx: 0.92, dy: 0.6)))
    }

    private func startEditingControlCenter(until addControl: XCUIElement) {
        let emptySpotInControls = CGVector(dx: 0.5, dy: 0.88)
        springboard.coordinate(withNormalizedOffset: emptySpotInControls).press(forDuration: 2)
        XCTAssertTrue(addControl.waitForExistence(timeout: 10), springboard.debugDescription)
    }

    private func element(labeled labels: [String]) -> XCUIElement {
        springboard.descendants(matching: .any)
            .matching(NSPredicate(format: "label IN %@", labels)).firstMatch
    }
}
