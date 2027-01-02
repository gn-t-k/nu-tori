import Foundation
import NuToriAPI
import NuToriCore
import SwiftData

@Model
nonisolated final class CachedGoal {
    @Attribute(.unique) var goalId: UUID
    var startedDay: String
    var startingWeightTrendKilograms: Double
    var targetWeightKilograms: Double
    var decidedAt: Date
    var timeZoneIdentifier: String
    var direction: String
    var deadlineDay: String?
    var pacePlan: String?
    var endedDay: String?
    var nextGoalId: UUID?
    var endReason: String?
    var achievedDay: String?
    var achievementJudgedAt: Date?
    var achievementTimeZoneIdentifier: String?
    var deadlineWeightTrendKilograms: Double?
    var deadlineConfirmedAt: Date?
    var deadlineConfirmationTimeZoneIdentifier: String?
    var rests: [StoredRest] = []

    init(_ goal: Goal) {
        goalId = goal.id
        startedDay = ""
        startingWeightTrendKilograms = 0
        targetWeightKilograms = 0
        decidedAt = .distantPast
        timeZoneIdentifier = ""
        direction = ""
        apply(goal)
    }

    func apply(_ goal: Goal) {
        startedDay = goal.startedDay.yearMonthDay
        startingWeightTrendKilograms = goal.startingWeightTrendKilograms
        targetWeightKilograms = goal.targetWeightKilograms
        decidedAt = goal.decidedAt
        timeZoneIdentifier = goal.timeZone.identifier
        direction = Self.stored(goal.direction)
        deadlineDay = goal.direction.weightChange?.deadlineDay.yearMonthDay
        pacePlan = goal.direction.weightChange.map { Self.stored($0.pacePlan) }
        endedDay = goal.closure?.endedDay.yearMonthDay
        nextGoalId = goal.closure?.nextGoalId
        endReason = goal.closure.map { Self.stored($0.endReason) }
        achievedDay = goal.achievement?.achievedDay.yearMonthDay
        achievementJudgedAt = goal.achievement?.judgedAt
        achievementTimeZoneIdentifier = goal.achievement?.timeZone.identifier
        deadlineWeightTrendKilograms = goal.deadlineConfirmation?.deadlineWeightTrendKilograms
        deadlineConfirmedAt = goal.deadlineConfirmation?.confirmedAt
        deadlineConfirmationTimeZoneIdentifier = goal.deadlineConfirmation?.timeZone.identifier
        rests = goal.rests.map(StoredRest.init)
    }

    func goal() -> Goal? {
        guard let startedDay = CalendarDay(yearMonthDay: startedDay),
            let timeZone = TimeZone(identifier: timeZoneIdentifier),
            let direction = goalDirection()
        else {
            return nil
        }
        var closure: Goal.Closure?
        if endedDay != nil || nextGoalId != nil || endReason != nil {
            guard let endedDay = endedDay.flatMap(CalendarDay.init(yearMonthDay:)), let nextGoalId,
                let endReason = goalEndReason()
            else {
                return nil
            }
            closure = Goal.Closure(endedDay: endedDay, nextGoalId: nextGoalId, endReason: endReason)
        }
        var achievement: Goal.Achievement?
        if achievedDay != nil || achievementJudgedAt != nil || achievementTimeZoneIdentifier != nil
        {
            guard let achievedDay = achievedDay.flatMap(CalendarDay.init(yearMonthDay:)),
                let achievementJudgedAt,
                let timeZone = achievementTimeZoneIdentifier.flatMap(TimeZone.init(identifier:))
            else {
                return nil
            }
            achievement = Goal.Achievement(
                achievedDay: achievedDay, judgedAt: achievementJudgedAt, timeZone: timeZone)
        }
        var deadlineConfirmation: Goal.DeadlineConfirmation?
        if deadlineWeightTrendKilograms != nil || deadlineConfirmedAt != nil
            || deadlineConfirmationTimeZoneIdentifier != nil
        {
            guard let deadlineWeightTrendKilograms, let deadlineConfirmedAt,
                let timeZone = deadlineConfirmationTimeZoneIdentifier.flatMap(
                    TimeZone.init(identifier:))
            else {
                return nil
            }
            deadlineConfirmation = Goal.DeadlineConfirmation(
                deadlineWeightTrendKilograms: deadlineWeightTrendKilograms,
                confirmedAt: deadlineConfirmedAt, timeZone: timeZone)
        }
        let goalRests = rests.compactMap { $0.rest() }
        guard goalRests.count == rests.count else { return nil }
        return Goal(
            id: goalId, startedDay: startedDay,
            startingWeightTrendKilograms: startingWeightTrendKilograms,
            targetWeightKilograms: targetWeightKilograms, decidedAt: decidedAt,
            timeZone: timeZone, direction: direction, achievement: achievement,
            deadlineConfirmation: deadlineConfirmation, closure: closure,
            rests: goalRests)
    }

    nonisolated struct StoredRest: Codable {
        let id: UUID
        let startedDay: String
        let resumesDay: String
        let energyKilocalories: Int
        let proteinGrams: Int
        let fatGrams: Int
        let carbohydrateGrams: Int

        init(_ rest: Goal.Rest) {
            id = rest.id
            startedDay = rest.startedDay.yearMonthDay
            resumesDay = rest.resumesDay.yearMonthDay
            energyKilocalories = rest.dailyGuide.energyKilocalories
            proteinGrams = rest.dailyGuide.proteinGrams
            fatGrams = rest.dailyGuide.fatGrams
            carbohydrateGrams = rest.dailyGuide.carbohydrateGrams
        }

        func rest() -> Goal.Rest? {
            guard let startedDay = CalendarDay(yearMonthDay: startedDay),
                let resumesDay = CalendarDay(yearMonthDay: resumesDay)
            else { return nil }
            return Goal.Rest(
                id: id, startedDay: startedDay, resumesDay: resumesDay,
                dailyGuide: DailyGuidePlan(
                    energyKilocalories: energyKilocalories, proteinGrams: proteinGrams,
                    fatGrams: fatGrams, carbohydrateGrams: carbohydrateGrams))
        }
    }

    private func goalEndReason() -> Goal.EndReason? {
        switch endReason {
        case "switched": .switched
        case "moved_to_maintenance": .movedToMaintenance
        // swiftlint:disable:next no_default_in_switch - 置き場の文字列は、知らない値を読めないとみなす
        default: nil
        }
    }

    private func goalDirection() -> Goal.Direction? {
        switch direction {
        case "lose": weightChange().map { .lose($0) }
        case "gain": weightChange().map { .gain($0) }
        case "maintain": .maintain
        // swiftlint:disable:next no_default_in_switch - 置き場の文字列は、知らない値を読めないとみなす
        default: nil
        }
    }

    private func weightChange() -> Goal.WeightChange? {
        guard let deadlineDay = deadlineDay.flatMap(CalendarDay.init(yearMonthDay:)) else {
            return nil
        }
        let plan: Goal.PacePlan? =
            switch pacePlan {
            case "gentle": .gentle
            case "standard": .standard
            case "hard": .hard
            case "custom": .custom
            // swiftlint:disable:next no_default_in_switch - 置き場の文字列は、知らない値を読めないとみなす
            default: nil
            }
        return plan.map { Goal.WeightChange(deadlineDay: deadlineDay, pacePlan: $0) }
    }

    private static func stored(_ direction: Goal.Direction) -> String {
        switch direction {
        case .lose: "lose"
        case .gain: "gain"
        case .maintain: "maintain"
        }
    }

    private static func stored(_ endReason: Goal.EndReason) -> String {
        switch endReason {
        case .switched: "switched"
        case .movedToMaintenance: "moved_to_maintenance"
        }
    }

    private static func stored(_ pacePlan: Goal.PacePlan) -> String {
        switch pacePlan {
        case .gentle: "gentle"
        case .standard: "standard"
        case .hard: "hard"
        case .custom: "custom"
        }
    }
}
