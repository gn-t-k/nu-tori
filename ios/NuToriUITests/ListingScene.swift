import XCTest

enum ListingScene: String, CaseIterable {
    case stepWeigh = "step-weigh"
    case stepPhoto = "step-photo"
    case stepGuide = "step-guide"
    case photoEstimated = "photo-estimated"
    case nutritionLabel = "nutrition-label"
    case textMeal = "text-meal"
    case dish = "dish"
    case weeklyReview = "weekly-review"
    case todaySummary = "today-summary"
    case goalProposals = "goal-proposals"
    case daySummary = "day-summary"
    case weekFood = "week-food"
    case weightTrend = "weight-trend"
    case dailyGuide = "daily-guide"
    case photoMeal = "photo-meal"
    case shopAdvice = "shop-advice"

    @MainActor func launch() -> XCUIApplication {
        switch self {
        case .stepWeigh:
            open(api: .listingSampleBeforeWeighing)
        case .weeklyReview, .daySummary, .weekFood, .weightTrend, .dailyGuide:
            open(api: .listingSample)
        case .goalProposals:
            open(api: .listingSampleBeforeGoal, now: .listingSampleGoalSetupDay)
        case .stepGuide:
            open(api: .listingSampleBeforeWeighing, now: .listingSampleMondayBeforeWeighing)
        case .stepPhoto:
            // 写真は LP の見本と同じ Wikimedia Commons の CC0（Ocdp）のおにぎりで、nu-tori の利用者の食事ではない。
            open(api: .listingSample, photo: "onigiri")
        case .photoEstimated, .dish, .photoMeal, .todaySummary:
            // 写真と推定の結果は LP の見本のカレーライスと同じ（出どころは stepPhoto と同じ）
            open(api: .listingSamplePhotoEstimated, photo: "curry")
        case .nutritionLabel:
            // 写真は架空の商品の箱を 3D で描いたもの
            open(api: .listingSampleNutritionLabel, photo: "granola-bar")
        case .textMeal:
            open(api: .listingSampleTextMeal)
        case .shopAdvice:
            open(api: .listingSampleShopAdvice)
        }
    }

    @MainActor func prepare(_ app: XCUIApplication) -> Bool {
        switch self {
        case .stepWeigh:
            return Self.stepWeight(app)
        case .stepPhoto:
            return Self.pickPhoto(app, until: "推定しています…")
        case .stepGuide:
            let changed =
                app.descendants(matching: .any)["daily-guide-change-notice"]
                .waitForExistence(timeout: 10)
                && app.buttons["weekly-review-card"].exists
            return changed && !app.staticText(containing: "77.7 kg").exists
                && !app.otherElements["weight-notice"].exists
        case .photoEstimated:
            return Self.pickPhoto(app, until: "カレーライス")
        case .nutritionLabel:
            return Self.pickPhoto(app, until: "グラノーラバー")
        case .dish:
            guard Self.openTodaysPhotoMeal(app) else { return false }
            app.mealDish(named: "カレーライス").tap()
            guard app.navigationBars["カレーライス"].waitForExistence(timeout: 5) else { return false }
            guard app.textFields["dish-ingredient-quantity"].firstMatch.waitForExistence(timeout: 5)
            else { return false }
            Thread.sleep(forTimeInterval: 1)
            return true
        case .weeklyReview:
            guard Self.openGoalScreen(app) else { return false }
            let ready = Self.goalChartsShown(app, onScreen: false)
            Thread.sleep(forTimeInterval: 1)
            return ready
        case .goalProposals:
            return Self.openGoalProposals(app)
        case .todaySummary:
            // 今日は記録が無いと日のまとめに食べた量が出ないので、昼のカレーライスを撮って送ってから開く（LP の動画と同じ流れ）
            guard Self.pickPhoto(app, until: "カレーライス") else { return false }
            return Self.openTodaysSummary(app) && Self.showsFoodAgainstGuide(app)
        case .daySummary:
            return Self.openYesterdaysSummary(app)
        case .weekFood:
            return Self.openLastWeeksFood(app)
        case .weightTrend:
            return Self.openTodaysWeightScreen(app)
        case .dailyGuide:
            return Self.openDailyGuideCard(app)
        case .photoMeal:
            guard Self.openTodaysPhotoMeal(app) else { return false }
            Thread.sleep(forTimeInterval: 1)
            return true
        case .textMeal:
            guard Self.waitForTodaysWeight(app), app.composerField.waitForExistence(timeout: 5)
            else { return false }
            app.composerField.tap()
            app.composerField.typeText("朝はお茶漬けを食べた")
            app.buttons["composer-send"].tap()
            let card = app.buttons.matching(
                NSPredicate(format: "identifier == %@ AND label CONTAINS %@", "meal-card", "お茶漬け")
            ).firstMatch
            guard card.waitForExistence(timeout: 30) else { return false }
            return Self.dismissKeyboard(app)
        case .shopAdvice:
            guard Self.waitForTodaysWeight(app), app.composerField.waitForExistence(timeout: 5)
            else { return false }
            app.composerField.tap()
            app.composerField.typeText("〇〇バーガーに来たんだけど、何がおすすめ？")
            app.buttons["composer-send"].tap()
            let advice = app.element("reply", containing: "ロースカツバーガー")
            guard advice.waitForExistence(timeout: 30) else { return false }
            return Self.dismissKeyboard(app)
        }
    }

    private var replyLineCount: Int {
        switch self {
        case .textMeal: 8
        case .stepWeigh, .photoEstimated, .nutritionLabel: 5
        case .stepPhoto, .stepGuide: 2
        case .dish, .weeklyReview, .todaySummary, .goalProposals, .daySummary, .weekFood,
            .weightTrend, .dailyGuide, .photoMeal, .shopAdvice:
            0
        }
    }

    @MainActor private func open(
        api: UITestLaunchValues.API, now: UITestNow = .listingSampleWednesday, photo: String? = nil
    ) -> XCUIApplication {
        let timeZone = "Asia/Tokyo"
        return .launched(
            account: .signedIn, api: api, healthLatestKilograms: nil,
            pickedPhotos: photo.map {
                UITestLaunchValues.PickedPhotos(source: .files([Self.photoPath($0)]))
            },
            now: now,
            cacheHoldsRecords: true, timeZone: timeZone, japaneseLocale: true,
            listingReplyLineCount: replyLineCount)
    }

    @MainActor static func waitForTodaysWeight(_ app: XCUIApplication) -> Bool {
        app.staticText(containing: "77.8 kg").waitForExistence(timeout: 10)
            && !app.staticTexts["記録を読み込んでいます…"].exists
    }

    @MainActor private static func stepWeight(_ app: XCUIApplication) -> Bool {
        let notice = app.otherElements["weight-notice"]
        let increase = notice.buttons["0.1 kg 増やす"]
        guard increase.waitForExistence(timeout: 10) else { return false }
        increase.tap()
        let shown = notice.descendants(matching: .any).matching(
            NSPredicate(format: "label CONTAINS %@ OR value CONTAINS %@", "77.8", "77.8")
        ).firstMatch
        guard shown.waitForExistence(timeout: 5) else { return false }
        Thread.sleep(forTimeInterval: 1)
        return !app.keyboards.firstMatch.exists
    }

    @MainActor private static func openGoalProposals(_ app: XCUIApplication) -> Bool {
        guard app.staticText(containing: "78.1 kg").waitForExistence(timeout: 10) else {
            return false
        }
        let start = app.buttons["goal-setup-start"]
        guard app.scrollUntilExists(start) else { return false }
        start.tap()
        let lose = app.buttons["goal-setup-direction-lose"]
        guard lose.waitForExistence(timeout: 5) else { return false }
        lose.tap()
        let next = app.buttons["goal-setup-next"]
        guard next.waitForExistence(timeout: 5) else { return false }
        next.tap()
        let standard = app.buttons["goal-setup-proposal-standard"]
        guard standard.waitForExistence(timeout: 10),
            app.buttons["goal-setup-proposal-hard"].exists,
            app.buttons["goal-setup-proposal-start"].exists
        else { return false }
        Thread.sleep(forTimeInterval: 1)
        return standard.isHittable && app.buttons["goal-setup-proposal-start"].isHittable
    }

    @MainActor private static func openTodaysSummary(_ app: XCUIApplication) -> Bool {
        guard waitForTodaysWeight(app) else { return false }
        return app.openTodaySummary()
    }

    @MainActor private static func openYesterdaysSummary(_ app: XCUIApplication) -> Bool {
        guard openTodaysSummary(app) else { return false }
        app.buttons["前の日"].tap()
        return showsFoodAgainstGuide(app)
    }

    @MainActor private static func showsFoodAgainstGuide(_ app: XCUIApplication) -> Bool {
        let food = app.descendants(matching: .any)["day-food"]
        guard food.waitForExistence(timeout: 5),
            food.label.contains("/ 1,750 kcal")
        else { return false }
        Thread.sleep(forTimeInterval: 1)
        return true
    }

    @MainActor private static func openLastWeeksFood(_ app: XCUIApplication) -> Bool {
        guard openYesterdaysSummary(app) else { return false }
        let weekRow = app.buttons["day-summary-weekly-review"]
        guard weekRow.waitForExistence(timeout: 5) else { return false }
        weekRow.tap()
        let previous = app.buttons["weekly-review-previous-week"]
        guard previous.waitForExistence(timeout: 5) else { return false }
        previous.tap()
        let lastWeek = app.descendants(matching: .any).matching(
            NSPredicate(format: "label CONTAINS %@", "1月12日〜18日")
        ).firstMatch
        guard lastWeek.waitForExistence(timeout: 5) else { return false }
        let heading = app.staticTexts["食べた量"]
        guard pullUp(heading, below: app.navigationBars["週の振り返り"], in: app) else {
            return false
        }
        let guide = app.staticText(containing: "1日の目安")
        let shown = guide.waitForExistence(timeout: 5) && guide.isHittable
        Thread.sleep(forTimeInterval: 1)
        return shown
    }

    @MainActor private static func openGoalScreen(_ app: XCUIApplication) -> Bool {
        guard waitForTodaysWeight(app) else { return false }
        let goalLink = app.buttons["goal-link"]
        guard goalLink.waitForExistence(timeout: 5) else { return false }
        goalLink.tap()
        return app.navigationBars["目標"].waitForExistence(timeout: 5)
    }

    @MainActor private static func openTodaysPhotoMeal(_ app: XCUIApplication) -> Bool {
        guard pickPhoto(app, until: "カレーライス") else { return false }
        todaysPhotoMealCard(app).tap()
        return app.navigationBars["食事"].waitForExistence(timeout: 5)
            && app.mealDish(named: "カレーライス").waitForExistence(timeout: 5)
    }

    @MainActor private static func openDailyGuideCard(_ app: XCUIApplication) -> Bool {
        guard openGoalScreen(app) else { return false }
        let heading = app.staticTexts["体重の傾向"]
        guard pullUp(heading, below: app.navigationBars["目標"], in: app) else { return false }
        let shown = goalChartsShown(app, onScreen: true)
        Thread.sleep(forTimeInterval: 1)
        return shown
    }

    @MainActor private static func goalChartsShown(_ app: XCUIApplication, onScreen: Bool) -> Bool {
        let weightChart = app.descendants(matching: .any)["goal-weight-chart"]
        let energyChart = app.descendants(matching: .any)["goal-energy-chart"]
        guard weightChart.waitForExistence(timeout: 5), energyChart.exists else { return false }
        return !onScreen || (weightChart.isHittable && energyChart.isHittable)
    }

    @MainActor private static func pullUp(
        _ heading: XCUIElement, below navigationBar: XCUIElement, in app: XCUIApplication
    ) -> Bool {
        guard app.scrollUntilExists(heading, maxSwipes: 2), heading.isHittable,
            navigationBar.exists
        else { return false }
        let destination = app.coordinate(withNormalizedOffset: .zero).withOffset(
            CGVector(dx: heading.frame.midX, dy: navigationBar.frame.maxY + 24))
        heading.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.5)).press(
            forDuration: 0.1, thenDragTo: destination, withVelocity: .slow,
            thenHoldForDuration: 0.5)
        return true
    }

    @MainActor private static func openTodaysWeightScreen(_ app: XCUIApplication) -> Bool {
        guard openTodaysSummary(app) else { return false }
        let weightRow = app.buttons["day-summary-weight"]
        guard weightRow.waitForExistence(timeout: 5) else { return false }
        weightRow.tap()
        guard app.descendants(matching: .any)["weight-screen"].waitForExistence(timeout: 5),
            app.navigationBars["体重"].waitForExistence(timeout: 5)
        else { return false }
        Thread.sleep(forTimeInterval: 1)
        return true
    }

    @MainActor private static func pickPhoto(_ app: XCUIApplication, until text: String) -> Bool {
        guard waitForTodaysWeight(app) else { return false }
        guard app.recordPickedPhotos() else { return false }
        let shown = XCTNSPredicateExpectation(
            predicate: NSPredicate(format: "label CONTAINS %@", text),
            object: todaysPhotoMealCard(app))
        guard XCTWaiter().wait(for: [shown], timeout: 30) == .completed else { return false }
        Thread.sleep(forTimeInterval: 2)
        return true
    }

    @MainActor static func todaysPhotoMealCard(_ app: XCUIApplication) -> XCUIElement {
        app.buttons.matching(
            NSPredicate(format: "identifier == %@ AND value CONTAINS %@", "meal-card", "9:41")
        ).firstMatch
    }

    @MainActor private static func dismissKeyboard(_ app: XCUIApplication) -> Bool {
        let heading = app.otherElements["day-section-2026-01-21"].staticTexts.firstMatch
        guard heading.waitForExistence(timeout: 5) else { return false }
        heading.tap()
        guard app.keyboards.firstMatch.waitForNonExistence(timeout: 5) else { return false }
        Thread.sleep(forTimeInterval: 1)
        return true
    }

    private static func photoPath(_ name: String) -> String {
        URL(filePath: #filePath)
            .deletingLastPathComponent()
            .deletingLastPathComponent()
            .deletingLastPathComponent()
            .appending(path: "site/public/landing-a/\(name).webp")
            .path(percentEncoded: false)
    }
}
