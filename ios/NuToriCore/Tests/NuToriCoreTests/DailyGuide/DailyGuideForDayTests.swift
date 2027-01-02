import Foundation
import NuToriAPI
import NuToriCore
import Testing

@Suite("その日の1日の目安")
struct DailyGuideForDayTests {
    // swiftlint:disable:next no_parameterized_test - 入力と期待値は shared/ の JSON にあり、サーバーのテストと同じ表を回す
    @Test(
        "その日を含む目標と、その目標の当てる始まりの日がその日以前で最も遅い1日の目安を返すこと",
        arguments: try SharedTestCases.decode(
            [TestCase].self, fromFileNamed: "daily-guide-for-day.test-cases.json")
    )
    func findsGuideForDay(testCase: TestCase) {
        let found = DailyGuideForDay(
            on: testCase.calendarDay, goals: testCase.goals, dailyGuides: testCase.dailyGuides)

        #expect(found?.goal.id == testCase.goalId)
        #expect(found?.dailyGuide?.id == testCase.dailyGuideId)
        #expect(found?.rest?.id == testCase.restId)
        #expect(
            found?.amounts == found?.rest?.dailyGuide ?? found?.dailyGuide?.amounts)
    }

    struct TestCase: Decodable, Sendable, CustomTestStringConvertible {
        let name: String
        let calendarDay: CalendarDay
        let goals: [Goal]
        let dailyGuides: [DailyGuide]
        let goalId: UUID?
        let dailyGuideId: UUID?
        let restId: UUID?

        var testDescription: String { name }

        init(from decoder: any Decoder) throws {
            let container = try decoder.container(keyedBy: CodingKeys.self)
            name = try container.decode(String.self, forKey: .name)
            calendarDay = try container.decodeCalendarDay(forKey: .calendarDay)
            goals = try container.decode([InputGoal].self, forKey: .goals).map(\.goal)
            dailyGuides = try container.decode([InputDailyGuide].self, forKey: .dailyGuides).map(
                \.dailyGuide)
            goalId = try container.decode(UUID?.self, forKey: .goalId)
            dailyGuideId = try container.decode(UUID?.self, forKey: .dailyGuideId)
            restId = try container.decode(UUID?.self, forKey: .restId)
        }

        private enum CodingKeys: String, CodingKey {
            case name
            case calendarDay
            case goals
            case dailyGuides
            case goalId
            case dailyGuideId
            case restId
        }
    }

    struct InputGoal: Decodable {
        let goal: Goal

        init(from decoder: any Decoder) throws {
            let container = try decoder.container(keyedBy: CodingKeys.self)
            let id = try container.decode(UUID.self, forKey: .id)
            let closure: Goal.Closure? =
                container.contains(.endedOn)
                ? Goal.Closure(
                    endedDay: try container.decodeCalendarDay(forKey: .endedOn), nextGoalId: UUID(),
                    endReason: .switched)
                : nil
            goal = Goal(
                id: id,
                startedDay: try container.decodeCalendarDay(forKey: .startedOn),
                startingWeightTrendKilograms: 65.0,
                targetWeightKilograms: 65.0,
                decidedAt: try container.decode(Date.self, forKey: .decidedAt),
                timeZone: .gmt,
                direction: .maintain,
                achievement: nil, deadlineConfirmation: nil,
                closure: closure,
                rests: try container.decodeIfPresent([InputRest].self, forKey: .rests)?
                    .map(\.rest) ?? []
            )
        }

        private enum CodingKeys: String, CodingKey {
            case id
            case startedOn
            case decidedAt
            case endedOn
            case rests
        }
    }

    struct InputRest: Decodable {
        let rest: Goal.Rest

        init(from decoder: any Decoder) throws {
            let container = try decoder.container(keyedBy: CodingKeys.self)
            rest = Goal.Rest(
                id: try container.decode(UUID.self, forKey: .id),
                startedDay: try container.decodeCalendarDay(forKey: .startedOn),
                resumesDay: try container.decodeCalendarDay(forKey: .resumesOn),
                dailyGuide: DailyGuidePlan(
                    energyKilocalories: 2200, proteinGrams: 130, fatGrams: 61,
                    carbohydrateGrams: 283))
        }

        private enum CodingKeys: String, CodingKey {
            case id
            case startedOn
            case resumesOn
        }
    }

    struct InputDailyGuide: Decodable {
        let dailyGuide: DailyGuide

        init(from decoder: any Decoder) throws {
            let container = try decoder.container(keyedBy: CodingKeys.self)
            dailyGuide = DailyGuide(
                id: try container.decode(UUID.self, forKey: .id),
                goalId: try container.decode(UUID.self, forKey: .goalId),
                expenditureEstimateId: UUID(),
                effectiveDay: try container.decodeCalendarDay(forKey: .effectiveOn),
                energyKilocalories: 1850,
                proteinGrams: 130,
                fatGrams: 50,
                carbohydrateGrams: 220,
                limitHits: []
            )
        }

        private enum CodingKeys: String, CodingKey {
            case id
            case goalId
            case effectiveOn
        }
    }
}

extension KeyedDecodingContainer {
    fileprivate func decodeCalendarDay(forKey key: Key) throws -> CalendarDay {
        let text = try decode(String.self, forKey: key)
        guard let day = CalendarDay(yearMonthDay: text) else {
            throw DecodingError.dataCorruptedError(
                forKey: key, in: self, debugDescription: "YYYY-MM-DD の形でない: \(text)")
        }
        return day
    }
}
