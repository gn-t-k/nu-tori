import XCTest

extension XCUIApplication {
    @MainActor static func launched(
        account: String,
        appleSignIn: String = "succeeded",
        api: String = "online",
        healthAuthorization: String = "already-requested",
        healthLatestKilograms: String?,
        healthWrite: String = "authorized",
        healthResponds: Bool = true,
        pickedPhotos: UITestPickedPhotos? = nil,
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
        liveDeviceBoundaries: Bool = false
    ) -> XCUIApplication {
        let app = XCUIApplication()
        app.launchEnvironment["UI_TEST_ACCOUNT"] = account
        app.launchEnvironment["UI_TEST_APPLE_SIGN_IN"] = appleSignIn
        app.launchEnvironment["UI_TEST_API"] = api
        app.launchEnvironment["UI_TEST_HEALTH_AUTHORIZATION"] = healthAuthorization
        if let healthLatestKilograms {
            app.launchEnvironment["UI_TEST_HEALTH_LATEST_KG"] = healthLatestKilograms
        }
        app.launchEnvironment["UI_TEST_HEALTH_WRITE"] = healthWrite
        if !healthResponds {
            app.launchEnvironment["UI_TEST_HEALTH"] = "unresponsive"
        }
        if let pickedPhotos {
            switch pickedPhotos.source {
            case .solidColors(let count):
                app.launchEnvironment["UI_TEST_PICKED_PHOTOS"] = String(count)
            case .files(let files):
                app.launchEnvironment["UI_TEST_PICKED_PHOTO_FILES"] = files.joined(separator: "\n")
            case .takenAt(let exifDateTimes):
                app.launchEnvironment["UI_TEST_PICKED_PHOTOS_TAKEN_AT"] =
                    exifDateTimes.joined(separator: ",")
            }
            app.launchEnvironment["UI_TEST_PICKED_PHOTOS_LOADING_SECONDS"] = String(
                pickedPhotos.loadingSeconds)
        }
        if let listingReplyLineCount {
            app.launchEnvironment["UI_TEST_LISTING_REPLY_LINE_COUNT"] = String(
                listingReplyLineCount)
        }
        if let lockoutDefaults {
            app.launchEnvironment["UI_TEST_LOCKOUT_DEFAULTS"] = lockoutDefaults
        }
        if let composerDrafts {
            app.launchEnvironment["UI_TEST_COMPOSER_DRAFTS"] = composerDrafts
        }
        app.launchEnvironment["UI_TEST_NOW"] = now.launchValue
        if dayPassesOnReturn {
            app.launchEnvironment["UI_TEST_DAY_PASSES_ON_RETURN"] = "1"
        }
        if cacheHoldsRecords {
            app.launchEnvironment["UI_TEST_CACHE_HOLDS_RECORDS"] = "1"
        }
        if mealReminderNotified {
            app.launchEnvironment["UI_TEST_MEAL_REMINDER_NOTIFIED"] = "1"
        }
        if weightReminderNotified {
            app.launchEnvironment["UI_TEST_WEIGHT_REMINDER_NOTIFIED"] = "1"
        }
        if liveDeviceBoundaries {
            app.launchEnvironment["UI_TEST_DEVICE_BOUNDARIES"] = "live"
        }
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
            account: "signed-in", api: "app-build-unsupported", healthLatestKilograms: nil,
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
        let intake = buttons["today-intake"]
        guard intake.waitForExistence(timeout: 5) else { return false }
        intake.tap()
        if buttons["day-list-dismiss"].waitForExistence(timeout: 2) {
            intake.tap()
        }
        return otherElements["day-summary"].waitForExistence(timeout: 5)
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
