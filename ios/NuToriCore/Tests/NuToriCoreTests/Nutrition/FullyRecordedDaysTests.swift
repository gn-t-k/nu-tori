import NuToriCore
import Testing

@Suite("全部書けた日")
struct FullyRecordedDaysTests {
    // swiftlint:disable:next no_parameterized_test - 入力と期待値は shared/ の JSON にあり、サーバーのテストと同じ表を回す
    @Test(
        "サーバーと同じ入力から、同じ日を返すこと",
        arguments: try SharedTestCases.decode(
            [TestCase].self, fromFileNamed: "fully-recorded-days.test-cases.json")
    )
    func matchesServer(testCase: TestCase) throws {
        let firstDay = try #require(CalendarDay(yearMonthDay: testCase.firstDay))
        let lastDay = try #require(CalendarDay(yearMonthDay: testCase.lastDay))
        let found = FullyRecordedDays.find(
            in: firstDay...lastDay, intakes: try testCase.days.map { try $0.intake() },
            missingMealAnswers: try bySlot(testCase.missingMealAnswers).mapValues {
                try #require(MissingMealQuestion.Answer(rawValue: $0))
            })

        #expect(found.map(\.yearMonthDay) == testCase.expected)
    }

    struct TestCase: Decodable, Sendable, CustomTestStringConvertible {
        let name: String
        let firstDay: String
        let lastDay: String
        let days: [Day]
        let missingMealAnswers: [String: String]
        let expected: [String]

        var testDescription: String { name }
    }

    struct Day: Decodable, Sendable {
        let calendarDay: String
        let kcal: Double
        let kcalOfMainSlots: [String: Double]

        func intake() throws -> RecordedEnergyIntake {
            RecordedEnergyIntake(
                day: try #require(CalendarDay(yearMonthDay: calendarDay)), kilocalories: kcal,
                kilocaloriesBySlot: try bySlot(kcalOfMainSlots))
        }
    }
}

private func bySlot<Value>(_ values: [String: Value]) throws -> [MealSlot: Value] {
    Dictionary(
        uniqueKeysWithValues: try values.map { name, value in
            (try #require(MealSlot(rawValue: name)), value)
        })
}
