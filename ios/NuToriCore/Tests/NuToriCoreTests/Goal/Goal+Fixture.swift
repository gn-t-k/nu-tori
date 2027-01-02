import Foundation
import NuToriAPI
import NuToriCore
import Testing

extension Goal {
    static func losing(
        id: UUID = UUID(),
        startedOn startedDay: CalendarDay = CalendarDay(year: 2026, month: 10, day: 1),
        achievement: Achievement? = nil, deadlineConfirmation: DeadlineConfirmation? = nil,
        closure: Closure? = nil, rests: [Rest] = []
    ) throws -> Goal {
        Goal(
            id: id,
            startedDay: startedDay,
            startingWeightTrendKilograms: 72.4,
            targetWeightKilograms: 68.0,
            decidedAt: try Date("2026-10-01T08:30:00+09:00", strategy: .iso8601),
            timeZone: try #require(TimeZone(identifier: "Asia/Tokyo")),
            direction: .lose(
                WeightChange(
                    deadlineDay: CalendarDay(year: 2026, month: 12, day: 24), pacePlan: .standard)),
            achievement: achievement,
            deadlineConfirmation: deadlineConfirmation,
            closure: closure,
            rests: rests
        )
    }

    static func maintaining(
        id: UUID = UUID(),
        startedOn startedDay: CalendarDay = CalendarDay(year: 2026, month: 10, day: 20),
        kilograms: Double = 65.0, decidedAt: String = "2026-10-20T21:00:00+09:00",
        closure: Closure? = nil
    ) throws -> Goal {
        Goal(
            id: id,
            startedDay: startedDay,
            startingWeightTrendKilograms: kilograms,
            targetWeightKilograms: kilograms,
            decidedAt: try Date(decidedAt, strategy: .iso8601),
            timeZone: try #require(TimeZone(identifier: "Asia/Tokyo")),
            direction: .maintain,
            achievement: nil,
            deadlineConfirmation: nil,
            closure: closure
        )
    }
}

extension Goal.Rest {
    static func fixture(
        id: UUID = UUID(), from startedDay: CalendarDay, until resumesDay: CalendarDay
    ) -> Goal.Rest {
        Goal.Rest(
            id: id, startedDay: startedDay, resumesDay: resumesDay,
            dailyGuide: DailyGuidePlan(
                energyKilocalories: 2200, proteinGrams: 109, fatGrams: 61, carbohydrateGrams: 304))
    }
}

extension Goal.Achievement {
    static func inTokyo(on day: CalendarDay, judgedAt: String) throws -> Goal.Achievement {
        Goal.Achievement(
            achievedDay: day, judgedAt: try Date(judgedAt, strategy: .iso8601),
            timeZone: try #require(TimeZone(identifier: "Asia/Tokyo")))
    }
}

extension Goal.DeadlineConfirmation {
    static func inTokyo(weightTrendKilograms: Double, confirmedAt: String) throws
        -> Goal.DeadlineConfirmation
    {
        Goal.DeadlineConfirmation(
            deadlineWeightTrendKilograms: weightTrendKilograms,
            confirmedAt: try Date(confirmedAt, strategy: .iso8601),
            timeZone: try #require(TimeZone(identifier: "Asia/Tokyo")))
    }
}

extension SyncedGoal {
    static func losing(
        id: UUID, startedOn: String = "2026-10-01", deadlineOn: String = "2026-12-24",
        closure: Closure? = nil, rests: [Rest] = []
    ) throws -> SyncedGoal {
        SyncedGoal(
            id: id,
            startedOn: startedOn,
            startingWeightTrendKilograms: 72.4,
            targetWeightKilograms: 68.0,
            decidedAt: try Date("2026-10-01T08:30:00+09:00", strategy: .iso8601),
            timeZone: try #require(TimeZone(identifier: "Asia/Tokyo")),
            direction: .lose(.init(deadlineOn: deadlineOn, pacePlan: .standard)),
            achievement: nil,
            deadlineConfirmation: nil,
            closure: closure,
            rests: rests
        )
    }

    static func maintaining(id: UUID) throws -> SyncedGoal {
        SyncedGoal(
            id: id,
            startedOn: "2026-10-20",
            startingWeightTrendKilograms: 65.0,
            targetWeightKilograms: 65.0,
            decidedAt: try Date("2026-10-20T21:00:00+09:00", strategy: .iso8601),
            timeZone: try #require(TimeZone(identifier: "Asia/Tokyo")),
            direction: .maintain,
            achievement: nil,
            deadlineConfirmation: nil,
            closure: nil
        )
    }
}
