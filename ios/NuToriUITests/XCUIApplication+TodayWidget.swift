import XCTest

// ホーム画面の文言はシミュレーターの言語で決まり、英語のランナー（CI）では英語になる
private enum HomeScreenLabel {
    static let edit = ["編集", "Edit"]
    static let addWidget = ["ウィジェットを追加", "Add Widget"]
    static let done = ["完了", "Done"]
}

extension XCUIApplication {
    enum TodayWidgetSize {
        case small
        case medium
    }

    @MainActor static var springboard: XCUIApplication {
        XCUIApplication(bundleIdentifier: "com.apple.springboard")
    }

    @MainActor func addTodayWidget(_ size: TodayWidgetSize) {
        let emptySpotBelowIcons = CGVector(dx: 0.5, dy: 0.7)
        coordinate(withNormalizedOffset: emptySpotBelowIcons).press(forDuration: 1.2)
        let edit = button(labeled: HomeScreenLabel.edit)
        XCTAssertTrue(edit.waitForExistence(timeout: 5), debugDescription)
        edit.tap()
        let addWidget = button(labeled: HomeScreenLabel.addWidget)
        XCTAssertTrue(addWidget.waitForExistence(timeout: 5), debugDescription)
        addWidget.tap()
        let search = searchFields.firstMatch
        XCTAssertTrue(search.waitForExistence(timeout: 10), debugDescription)
        search.tap()
        search.typeText("nu-tori")
        let appCell = staticTexts["nu-tori"]
        XCTAssertTrue(appCell.waitForExistence(timeout: 10), debugDescription)
        appCell.tap()
        let preview = buttons["nu-tori, 今日の1日の丸"]
        XCTAssertTrue(preview.waitForExistence(timeout: 10), debugDescription)
        switch size {
        case .small: break
        case .medium: preview.swipeLeft()
        }
        let addBelowPreview = buttons.matching(
            NSPredicate(
                format: "label CONTAINS %@ OR label CONTAINS %@",
                argumentArray: HomeScreenLabel.addWidget)
        ).firstMatch
        XCTAssertTrue(addBelowPreview.waitForExistence(timeout: 5), debugDescription)
        addBelowPreview.tap()
        let done = button(labeled: HomeScreenLabel.done)
        XCTAssertTrue(done.waitForExistence(timeout: 5), debugDescription)
        done.tap()
    }

    @MainActor private func button(labeled labels: [String]) -> XCUIElement {
        buttons.matching(NSPredicate(format: "label IN %@", labels)).firstMatch
    }
}
