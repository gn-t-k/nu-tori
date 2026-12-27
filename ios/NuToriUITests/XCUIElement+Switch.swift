import XCTest

extension XCUIElement {
    // 行の真ん中を押してもスイッチは動かないので、右端を押す
    func tapSwitch() {
        coordinate(withNormalizedOffset: CGVector(dx: 0.93, dy: 0.5)).tap()
    }
}
