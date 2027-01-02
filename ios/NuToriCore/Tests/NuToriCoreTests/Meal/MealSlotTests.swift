import NuToriCore
import Testing

@Suite("食べた時間帯")
struct MealSlotTests {
    // swiftlint:disable:next no_parameterized_test - 入力と期待値は shared/ の JSON にあり、サーバーのテストと同じ表を回す
    @Test(
        "サーバーと同じ時間帯にすること",
        arguments: try SharedTestCases.decode(
            [TestCase].self, fromFileNamed: "meal-slots.test-cases.json")
    )
    func matchesServer(testCase: TestCase) throws {
        let parts = testCase.time.split(separator: ":").compactMap { Int($0) }
        let slot = MealSlot(at: ClockTime(hour: parts[0], minute: parts[1]))

        #expect(slot?.rawValue == testCase.slot)
    }

    struct TestCase: Decodable, Sendable, CustomTestStringConvertible {
        let time: String
        let slot: String?

        var testDescription: String { time }
    }
}
