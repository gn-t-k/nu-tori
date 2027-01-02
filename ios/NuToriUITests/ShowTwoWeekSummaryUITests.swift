import XCTest

@MainActor
final class ShowTwoWeekSummaryUITests: XCTestCase {
    private var app = XCUIApplication()

    override func setUp() async throws {
        try await super.setUp()
        continueAfterFailure = false
        app = .launched(
            account: .signedIn, api: .listingSampleBeforeDinner, healthLatestKilograms: nil,
            now: .listingSampleWednesdayBeforeDinner, cacheHoldsRecords: true,
            timeZone: "Asia/Tokyo")
        XCTAssertTrue(app.openEatenSheet())
    }

    func test_全部書けた日の平均と目安が2週間のまとめに出てミネラルとビタミンへ潜れること() {
        let energy = app.descendants(matching: .any)["two-week-energy"]
        XCTAssertTrue(energy.waitForExistence(timeout: 5))
        XCTAssertTrue(energy.label.contains("1,781 kcal"))
        XCTAssertTrue(energy.label.contains("目安より 144 kcal 少ない"))
        attachScreenshot(of: app, named: "食べた量のシート")

        let yesterday = app.buttons["day-row-2026-01-20"]
        XCTAssertTrue(app.scrollUntilExists(yesterday))
        XCTAssertTrue(app.staticText(containing: "食事を全部書けた12日の平均").exists)
        XCTAssertTrue(waitUntil(yesterday, matches: "value CONTAINS %@", "体重 77.7 kg"))
        XCTAssertTrue(waitUntil(yesterday, matches: "value CONTAINS %@", "kcal"))
        attachScreenshot(of: app, named: "2週間のまとめの下に並ぶ過去の日")

        app.swipeDown()
        let micronutrients = app.buttons["two-week-micronutrients"]
        XCTAssertTrue(waitUntilHittable(micronutrients))
        micronutrients.tap()
        XCTAssertTrue(app.navigationBars["2週間の栄養"].waitForExistence(timeout: 5))
        let calcium = app.descendants(matching: .any)["average-calcium_mg"].firstMatch
        XCTAssertTrue(app.scrollUntilExists(calcium))
        XCTAssertTrue(waitUntil(calcium, matches: "label CONTAINS %@", "130 mg"))
        XCTAssertTrue(calcium.label.contains("大人の基準 男性"))
        attachScreenshot(of: app, named: "2週間のミネラルとビタミン")

        calcium.tap()
        XCTAssertTrue(app.staticText(containing: "回で ").waitForExistence(timeout: 5))
        attachScreenshot(of: app, named: "カルシウムが多くとれた料理")
        let seafood = app.staticText(containing: "魚介を食べた日")
        XCTAssertTrue(app.scrollUntilExists(seafood, maxSwipes: 8))
        attachScreenshot(of: app, named: "2週間に食べたものと大人の基準")
    }

    func test_日のまとめから栄養の内訳を開けること() {
        app.buttons["eaten-today"].tap()
        XCTAssertTrue(app.daySummary.waitForExistence(timeout: 5))
        attachScreenshot(of: app, named: "栄養の内訳の行がある日のまとめ")
        app.buttons["day-summary-nutrients"].tap()
        XCTAssertTrue(app.navigationBars["1月21日の栄養"].waitForExistence(timeout: 5))
        XCTAssertTrue(app.staticText(containing: "カルシウム").exists)
        attachScreenshot(of: app, named: "日の栄養の内訳")
    }
}
