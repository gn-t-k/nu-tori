import XCTest

extension XCUIApplication {
    // 入力欄の書く欄。縦に伸びる TextField（UITextView）なので、種類を問わずに探す
    @MainActor var composerField: XCUIElement {
        descendants(matching: .any)["composer-field"]
    }

    @MainActor var addMealButton: XCUIElement {
        buttons["composer-add-meal"]
    }

    @MainActor func chooseFromAddMealMenu(_ title: String) -> Bool {
        guard addMealButton.waitForExistence(timeout: 5) else { return false }
        addMealButton.tap()
        let item = buttons[title]
        guard item.waitForExistence(timeout: 10) else { return false }
        item.tap()
        return true
    }
}
