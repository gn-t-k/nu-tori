import XCTest

/// 端末の境目を本物にして、テスト用の iPhone でだけ回す（`scripts/check ios-device-test`）。端末のヘルスケアに体重を書く。
/// ヘルスケアの許可のシートと、ヘルスケアアプリの文言は、端末の言語が日本語のときのもの
@MainActor
final class RecordWeightToHealthOnDeviceUITests: XCTestCase {
    private var app = XCUIApplication()
    /// アプリの時計を止める時刻。ヘルスケアに書く体重の時刻になる。
    /// ヘルスケアの記録は回すたびに残るので、決めた時刻で止めず、回した時刻にして、この回の記録を値と時刻で見分ける
    private let frozenAt = Date()

    override func setUp() async throws {
        try await super.setUp()
        continueAfterFailure = false
        // 毎回、まだ許可を求めていない状態から始める
        XCUIApplication().resetAuthorizationStatus(for: .health)
        app = .launched(
            account: "signed-in", api: "online", healthLatestKilograms: nil, now: .at(frozenAt),
            timeZone: nil, liveDeviceBoundaries: true)
    }

    func test_許可のシートで許可して記録した体重がヘルスケアアプリにnu_toriの記録として出ること() {
        XCTAssertTrue(app.buttons["composer-weight"].waitForExistence(timeout: 10))
        app.buttons["composer-weight"].tap()
        allowAllInHealthAuthorizationSheet()

        let field = app.otherElements["weight-entry-sheet"].textFields["体重の値"]
        XCTAssertTrue(field.waitForExistence(timeout: 10))
        XCTAssertTrue(app.keyboards.firstMatch.waitForExistence(timeout: 5))
        let kilograms = Self.kilograms(at: frozenAt)
        typeKilograms(kilograms)
        app.weightEntryRecordButton.tap()
        XCTAssertTrue(app.staticText(containing: "\(kilograms) kg").waitForExistence(timeout: 5))
        attachScreenshot(of: app, named: "記録した体重")

        let health = openWeightRecordsInHealthApp()
        // 行の label は「65.3, 10月5日 6:30, nu-tori」の形。値と分で、この回の記録を見分ける
        let row = health.cells.matching(
            NSPredicate(
                format: "label BEGINSWITH %@ AND label CONTAINS %@ AND label ENDSWITH %@",
                "\(kilograms),", "\(Self.minute(of: frozenAt)),", ", nu-tori")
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
        // 期間のページは出るまで数秒かかることがあるので、体重のシートが開くか、期間のページが出るかを待つ。
        // 一覧を送った勢いが残っているうちに押すと効かないことがあるので、許可のボタンが残っていれば押し直す
        let allData = sheet.staticTexts["すべての記録済みデータと今後のデータ"]
        let field = app.otherElements["weight-entry-sheet"].textFields["体重の値"]
        for _ in 0..<3 where allow.exists && !allData.exists && !field.exists {
            allow.tap()
            _ = waitUntil(timeout: 5) { allData.exists || field.exists }
        }
        XCTAssertTrue(allData.exists || field.exists)
        if allData.exists {
            allData.tap()
            sheet.buttons["許可"].tap()
        }
    }

    /// ヘルスケアアプリの、体重のすべての記録の一覧を開く
    private func openWeightRecordsInHealthApp() -> XCUIApplication {
        let health = XCUIApplication(bundleIdentifier: "com.apple.Health")
        health.launch()
        let summary = health.buttons["UIA.Health.Tab.Summary"]
        XCTAssertTrue(summary.waitForExistence(timeout: 10))
        finishOnboardingIfShown(in: health)
        // 開き直しても前の画面を覚えているので、概要のタブを押して一番上へ戻る（選ばれているタブを押すと戻る）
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

    /// ヘルスケアアプリを初めて開いたときの案内（ようこそ・プライバシー・身体の情報・通知）を、何も入れずに進める。
    private func finishOnboardingIfShown(in health: XCUIApplication) {
        // 案内は4ページ。iOS の版でページが増えても抜けられるよう、少し多めに回す
        for _ in 0..<8 {
            let next = health.buttons.matching(
                NSPredicate(
                    format:
                        "identifier BEGINSWITH 'UIA.Health.BuddyOnboarding' AND identifier ENDSWITH 'ContinueButton'"
                )
            ).firstMatch
            // 身体の情報のページだけは、続けるのボタンに識別子が無い
            let userInfoNext =
                health.navigationBars["WDBuddyFlowUserInfoView"].exists
                ? health.buttons["次へ"] : nil
            guard let found = next.exists ? next : userInfoNext else { return }
            // 次のページの続けるボタンも同じ述語に合うので、押したボタンは識別子か文言で引き直して、消えるのを待つ
            let button =
                found.identifier.isEmpty
                ? health.buttons[found.label] : health.buttons[found.identifier]
            button.tap()
            // 通知のページの続けるは、通知の許可のダイアログを出す。待つだけでは XCUITest の既定の割り込みの処理が働かないので、押して閉じる
            let alert = XCUIApplication(bundleIdentifier: "com.apple.springboard").alerts.firstMatch
            XCTAssertTrue(waitUntil(timeout: 10) { !button.exists || alert.exists })
            if alert.exists {
                alert.buttons.element(boundBy: 0).tap()
            }
            XCTAssertTrue(button.waitForNonExistence(timeout: 10))
        }
    }

    /// 60.1〜79.9 kg のうち、時刻の分で決まる値（「65.3」の形）。値は 199 分、行の分は 60 分で巡るので、同じ組に戻るのは約8日ごと。
    /// ヘルスケアアプリは 70.0 を「70」と書くので、小数の1桁目が 0 の値は使わない
    private static func kilograms(at date: Date) -> String {
        let minutes = Int(date.timeIntervalSince1970 / 60)
        var tenths = 601 + minutes % 199
        if tenths % 10 == 0 { tenths += 1 }
        return "\(tenths / 10).\(tenths % 10)"
    }

    /// ヘルスケアアプリの行の時刻の、分のところ（6:30 なら「:30」）。時は 12 時間制の端末で書き方が変わるので見ない
    private static func minute(of date: Date) -> String {
        String(format: ":%02d", Calendar.current.component(.minute, from: date))
    }

    /// 小数点のキーは、地域の設定で「.」か「,」になる
    private func typeKilograms(_ kilograms: String) {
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
