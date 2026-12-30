import XCTest

extension XCUIElement {
    @MainActor func replaceText(with text: String, length: Int) {
        clearText(length: length)
        typeText(text)
    }

    @MainActor func clearText(length: Int) {
        XCTAssertTrue(waitForExistence(timeout: 5))
        let afterLastCharacter = coordinate(withNormalizedOffset: CGVector(dx: 0, dy: 0.5))
            .withOffset(CGVector(dx: frame.width - 1, dy: 0))
        afterLastCharacter.tap()
        typeText(String(repeating: XCUIKeyboardKey.delete.rawValue, count: length + 2))
    }
}
