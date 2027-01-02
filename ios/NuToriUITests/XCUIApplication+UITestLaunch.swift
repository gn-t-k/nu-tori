import XCTest

extension XCUIApplication {
    @MainActor static func launched(
        account: UITestLaunchValues.Account,
        appleSignIn: UITestLaunchValues.AppleSignIn = .succeeded,
        api: UITestLaunchValues.API = .online,
        healthAuthorization: UITestLaunchValues.HealthAuthorization = .alreadyRequested,
        healthLatestKilograms: Double?,
        healthWriteAuthorized: Bool = true,
        healthResponds: Bool = true,
        pickedPhotos: UITestLaunchValues.PickedPhotos? = nil,
        lockoutDefaults: String? = nil,
        composerDrafts: String? = nil,
        now: UITestNow = .morningBeforeNotice,
        dayPassesOnReturn: Bool = false,
        cacheHoldsRecords: Bool = false,
        mealReminderNotified: Bool = false,
        weightReminderNotified: Bool = false,
        timeZone: String?,
        textSize: UITestTextSize? = nil,
        japaneseLocale: Bool = false,
        listingReplyLineCount: Int? = nil,
        deviceBoundaries: UITestLaunchValues.DeviceBoundaries = .substituted
    ) -> XCUIApplication {
        let app = XCUIApplication()
        let values = UITestLaunchValues(
            account: account, appleSignIn: appleSignIn, api: api,
            healthAuthorization: healthAuthorization, healthResponds: healthResponds,
            healthLatestKilograms: healthLatestKilograms,
            healthWriteAuthorized: healthWriteAuthorized, pickedPhotos: pickedPhotos,
            lockoutDefaultsName: lockoutDefaults, composerDraftsName: composerDrafts,
            now: now.launchValue, dayPassesOnReturn: dayPassesOnReturn,
            cacheHoldsRecords: cacheHoldsRecords, mealReminderNotified: mealReminderNotified,
            weightReminderNotified: weightReminderNotified,
            listingReplyLineCount: listingReplyLineCount, deviceBoundaries: deviceBoundaries)
        app.launchEnvironment.merge(values.environment) { _, new in new }
        if let timeZone {
            app.launchEnvironment["TZ"] = timeZone
        }
        if let textSize {
            app.launchArguments += ["-UIPreferredContentSizeCategoryName", textSize.rawValue]
        }
        if japaneseLocale {
            app.launchArguments += ["-AppleLanguages", "(ja)", "-AppleLocale", "ja_JP"]
        }
        app.launch()
        return app
    }

    @MainActor static func rememberLockout(in lockoutDefaults: String) {
        let app = launched(
            account: .signedIn, api: .appBuildUnsupported, healthLatestKilograms: nil,
            lockoutDefaults: lockoutDefaults, timeZone: nil)
        XCTAssertTrue(app.otherElements["app-lockout"].waitForExistence(timeout: 5))
        app.terminate()
    }

    // containing は静的なテキストごとに子孫まで問い合わせ、画面の要素が多いと探す途中で時間切れになるので、ラベルだけを見る
    @MainActor func staticText(containing text: String) -> XCUIElement {
        staticTexts.matching(NSPredicate(format: "label CONTAINS %@", text)).firstMatch
    }

    @MainActor func element(_ identifier: String, containing text: String) -> XCUIElement {
        descendants(matching: .any).matching(identifier: identifier)
            .matching(NSPredicate(format: "label CONTAINS %@", text)).firstMatch
    }

    @MainActor var shownDay: XCUIElement {
        descendants(matching: .any)["shown-day"]
    }

    @MainActor func openTodaySummary() -> Bool {
        guard openEatenSheet() else { return false }
        buttons["eaten-today"].tap()
        return daySummary.waitForExistence(timeout: 5)
    }

    @MainActor func openEatenSheet() -> Bool {
        let intake = buttons["today-intake"]
        guard intake.waitForExistence(timeout: 5) else { return false }
        intake.tap()
        return buttons["eaten-today"].waitForExistence(timeout: 5)
    }

    @MainActor var daySummary: XCUIElement {
        descendants(matching: .any)["day-summary"]
    }

    @MainActor func recordWeightTwoTenthsLower() {
        buttons["composer-weight"].tap()
        let decrease = otherElements["weight-entry-sheet"].buttons["0.1 kg 減らす"]
        XCTAssertTrue(decrease.waitForExistence(timeout: 5))
        decrease.tap()
        decrease.tap()
        weightEntryRecordButton.tap()
    }

    @MainActor var weightEntryRecordButton: XCUIElement {
        navigationBars["体重"].buttons["記録"]
    }

    @MainActor var weightEntryPreviousLine: XCUIElement {
        otherElements["weight-entry-sheet"].staticTexts.matching(
            NSPredicate(format: "label BEGINSWITH %@", "前回")
        ).firstMatch
    }

    @MainActor func waitUntilWeightEntrySheetIsExpanded() -> Bool {
        waitUntil {
            self.navigationBars["体重"].frame.minY < self.windows.firstMatch.frame.height * 0.2
        }
    }

    @MainActor func waitUntilWeightEntrySheetFitsContent() -> Bool {
        waitUntil {
            let spaceBelow =
                self.windows.firstMatch.frame.maxY - self.weightEntryPreviousLine.frame.maxY
            return (20..<100).contains(spaceBelow)
        }
    }

    @MainActor func waitUntilWeightEntrySheetSitsOnKeyboard(below lastElement: XCUIElement) -> Bool
    {
        waitUntil {
            let space = self.keyboards.firstMatch.frame.minY - lastElement.frame.maxY
            return (0..<100).contains(space)
        }
    }

    @MainActor func dragWeightEntryNavigationBar(toY: CGFloat) {
        navigationBars["体重"].coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.2))
            .press(
                forDuration: 0.1,
                thenDragTo: windows.firstMatch.coordinate(
                    withNormalizedOffset: CGVector(dx: 0.5, dy: toY)))
    }

    @MainActor private func waitUntil(_ condition: @escaping () -> Bool) -> Bool {
        let expectation = XCTNSPredicateExpectation(
            predicate: NSPredicate { _, _ in condition() }, object: nil)
        return XCTWaiter().wait(for: [expectation], timeout: 5) == .completed
    }

    // 小数点のキーは、地域の設定で「.」か「,」になる
    @MainActor func typeSeventyKilograms() {
        keys["7"].tap()
        keys["0"].tap()
        let decimal = keys["."]
        if decimal.exists {
            decimal.tap()
        } else {
            keys[","].tap()
        }
        keys["0"].tap()
    }

    @MainActor func openAccountScreen() {
        XCTAssertTrue(buttons["account"].waitForExistence(timeout: 5))
        buttons["account"].tap()
        XCTAssertTrue(otherElements["account-screen"].waitForExistence(timeout: 5))
    }

    @MainActor func confirmAccountDeletion() {
        let deleteButton = buttons["アカウントを削除"]
        // 一覧のいちばん下にあり、画面の外にあると作られないので、送って出す
        for _ in 0..<3 where !deleteButton.exists {
            swipeUp()
        }
        deleteButton.tap()
        let delete = alerts["アカウントを削除しますか？"].buttons["アカウントを削除"]
        XCTAssertTrue(delete.waitForExistence(timeout: 5))
        delete.tap()
    }
}
