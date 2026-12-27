import XCTest

extension XCUIApplication {
    @MainActor var composerPhotos: XCUIElementQuery {
        descendants(matching: .any).matching(identifier: "composer-photo")
    }

    @MainActor func takePhoto() -> Bool {
        guard chooseFromAddMealMenu("写真を撮る") else { return false }
        let shutter = buttons["camera-shutter"]
        guard shutter.waitForExistence(timeout: 5) else { return false }
        shutter.tap()
        return buttons["camera-use"].waitForExistence(timeout: 10)
    }

    @MainActor func usePhoto() -> Bool {
        buttons["camera-use"].tap()
        return composerPhotos.firstMatch.waitForExistence(timeout: 5)
            && buttons["camera-shutter"].waitForNonExistence(timeout: 5)
    }
}
