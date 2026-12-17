import XCTest

extension XCTestCase {
    @MainActor func waitUntil(
        _ element: XCUIElement, matches format: String, _ argument: String,
        timeout: TimeInterval = 30
    ) -> Bool {
        let expectation = XCTNSPredicateExpectation(
            predicate: NSPredicate(format: format, argument), object: element)
        return XCTWaiter().wait(for: [expectation], timeout: timeout) == .completed
    }

    @MainActor func waitUntil(
        timeout: TimeInterval = 10, _ condition: @escaping @MainActor () -> Bool
    ) -> Bool {
        let expectation = XCTNSPredicateExpectation(
            predicate: NSPredicate { _, _ in MainActor.assumeIsolated(condition) }, object: nil)
        return XCTWaiter().wait(for: [expectation], timeout: timeout) == .completed
    }

    @MainActor func waitUntilHittable(_ element: XCUIElement) -> Bool {
        let expectation = XCTNSPredicateExpectation(
            predicate: NSPredicate(format: "isHittable == true"), object: element)
        return XCTWaiter().wait(for: [expectation], timeout: 10) == .completed
    }

    @MainActor func waitUntil(_ element: XCUIElement, isAbove other: XCUIElement) async throws
        -> Bool
    {
        let deadline = ContinuousClock.now + .seconds(10)
        while element.frame.maxY > other.frame.minY {
            if ContinuousClock.now >= deadline {
                return false
            }
            try await Task.sleep(for: .milliseconds(200))
        }
        return true
    }
}
