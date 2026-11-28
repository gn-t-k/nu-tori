import XCTest

/// 端末の境目を本物にして、テスト用の iPhone でだけ回す（`scripts/check ios-device-test`）。端末のヘルスケアに体重を書く。
/// ヘルスケアの許可のシートと、ヘルスケアアプリの文言は、端末の言語が日本語のときのもの
@MainActor
final class RecordWeightToHealthOnDeviceUITests: XCTestCase {
    private var app = XCUIApplication()

    override func setUp() async throws {
        try await super.setUp()
        continueAfterFailure = false
        // 毎回、まだ許可を求めていない状態から始める
        XCUIApplication().resetAuthorizationStatus(for: .health)
        app = .launched(
            account: "signed-in", api: "online", healthLatestKilograms: nil, timeZone: nil,
            liveDeviceBoundaries: true)
    }

    func test_許可のシートで許可して記録した体重がヘルスケアアプリにnu_toriの記録として出ること() {
        XCTAssertTrue(app.buttons["composer-weight"].waitForExistence(timeout: 10))
        app.buttons["composer-weight"].tap()
        allowAllInHealthAuthorizationSheet()

        let field = app.otherElements["weight-entry-sheet"].textFields["体重の値"]
        XCTAssertTrue(field.waitForExistence(timeout: 10))
        XCTAssertTrue(app.keyboards.firstMatch.waitForExistence(timeout: 5))
        // 回すたびにヘルスケアに同じ時刻（UI_TEST_NOW）の記録が増えるので、回ごとに違う値にして、この回の記録を見分ける
        let kilograms = Self.kilogramsForThisRun()
        type(kilograms)
        app.weightEntryRecordButton.tap()
        XCTAssertTrue(app.staticText(containing: "\(kilograms) kg").waitForExistence(timeout: 5))
        attachScreenshot(of: app, named: "記録した体重")

        let health = openWeightRecordsInHealthApp()
        let row = health.cells.matching(
            NSPredicate(
                format: "label BEGINSWITH %@ AND label ENDSWITH %@", "\(kilograms),", ", nu-tori")
        ).firstMatch
        XCTAssertTrue(row.waitForExistence(timeout: 10))
        attachScreenshot(of: health, named: "ヘルスケアアプリの体重の記録")
    }

    /// 許可のシートは別のプロセス（HealthPrivacyService）が出す。iOS 27 では、続けて読み取りの期間を選ぶページが出る
    private func allowAllInHealthAuthorizationSheet() {
        let sheet = XCUIApplication(bundleIdentifier: "com.apple.HealthPrivacyService")
        let selectAll = sheet.cells["UIA.Health.AuthSheet.AllCategoryButton"]
        XCTAssertTrue(selectAll.waitForExistence(timeout: 10))
        selectAll.tap()
        // 許可のボタンは一覧の下にあり、送るまで作られない
        let allow = sheet.buttons["UIA.Health.Allow.Button"]
        for _ in 0..<3 where !allow.exists {
            sheet.tables.firstMatch.swipeUp()
        }
        allow.tap()
        let allData = sheet.staticTexts["すべての記録済みデータと今後のデータ"]
        if allData.waitForExistence(timeout: 3) {
            allData.tap()
            sheet.buttons["許可"].tap()
        }
    }

    /// ヘルスケアアプリの、体重のすべての記録の一覧を開く。初めて開いたときの案内は、テスト用の iPhone を用意するときに済ませておく
    private func openWeightRecordsInHealthApp() -> XCUIApplication {
        let health = XCUIApplication(bundleIdentifier: "com.apple.Health")
        health.launch()
        // 開き直しても前の画面を覚えているので、概要のタブを押して一番上へ戻る（選ばれているタブを押すと戻る）
        let summary = health.buttons["UIA.Health.Tab.Summary"]
        XCTAssertTrue(
            summary.waitForExistence(timeout: 10), "ヘルスケアアプリの初めての案内が出ていれば、手で済ませる")
        summary.tap()
        let showAll = health.cells["UIA.Health.ShowAllHealthData"]
        if !showAll.waitForExistence(timeout: 2) {
            summary.tap()
        }
        showAll.tap()
        health.cells["UIA.Health.Snippet.HKQuantityTypeIdentifierBodyMass"].tap()
        let records = health.cells["UIA.Health.Cell.DataTypeDetail.ShowAllDataItem"]
        for _ in 0..<3 where !records.exists {
            health.swipeUp()
        }
        records.tap()
        return health
    }

    /// 60.1〜79.9 kg のうち、回した時刻の分で決まる値（「65.3」の形）。
    /// ヘルスケアアプリは 70.0 を「70」と書くので、小数の1桁目が 0 の値は使わない
    private static func kilogramsForThisRun() -> String {
        let minutes = Int(Date().timeIntervalSince1970 / 60)
        var tenths = 601 + minutes % 199
        if tenths % 10 == 0 { tenths += 1 }
        return "\(tenths / 10).\(tenths % 10)"
    }

    /// 小数点のキーは、地域の設定で「.」か「,」になる
    private func type(_ kilograms: String) {
        for character in kilograms {
            if character == "." {
                let decimal = app.keys["."]
                if decimal.exists { decimal.tap() } else { app.keys[","].tap() }
            } else {
                app.keys[String(character)].tap()
            }
        }
    }
}
