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

    @MainActor func recordPickedPhotos() -> Bool {
        pickPhotos() && sendPickedPhotos()
    }

    @MainActor func pickPhotos() -> Bool {
        chooseFromAddMealMenu("写真を選ぶ") && waitForPickedPhotos()
    }

    @MainActor func waitForPickedPhotos() -> Bool {
        composerPhotos.firstMatch.waitForExistence(timeout: 10)
            && keyboards.firstMatch.waitForExistence(timeout: 5)
    }

    @MainActor func sendPickedPhotos() -> Bool {
        buttons["composer-send"].tap()
        return composerPhotos.firstMatch.waitForNonExistence(timeout: 10)
            && dismissKeyboardFromTimelineMargin()
    }

    // 食事のカードを押すと食事の画面が開き、動かすと見えている位置が変わるので、カードの左の余白を押す
    @MainActor private func dismissKeyboardFromTimelineMargin() -> Bool {
        coordinate(withNormalizedOffset: CGVector(dx: 0.02, dy: 0.32)).tap()
        return keyboards.firstMatch.waitForNonExistence(timeout: 5)
    }
}
