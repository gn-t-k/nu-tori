public import Foundation
public import NuToriAPI

public struct GoalSyncing: CacheApplying {
    public static let kindName = RecordKindName.goal

    public var name: RecordKindName { Self.kindName }

    public var writes: (any RecordKindWrites)? { nil }

    public init() {}

    public func apply(_ changes: [SyncChange], to cache: any KeyedRecordCache<Goal, UUID>) throws {
        for goal in current(from: changes) {
            try cache.upsert(goal)
        }
    }

    public func erase(_ cache: any KeyedRecordCache<Goal, UUID>) throws {
        try cache.removeAll()
    }

    public func current(from changes: [SyncChange]) -> [Goal] {
        changes.compactMap { change in
            guard case .goal(let synced) = change else { return nil }
            return Goal(synced)
        }
    }
}

extension Goal {
    init?(_ goal: SyncedGoal) {
        guard let startedDay = CalendarDay(yearMonthDay: goal.startedOn),
            let direction = Direction(goal.direction)
        else {
            return nil
        }
        var achievement: Achievement?
        if let synced = goal.achievement {
            guard let achievedDay = CalendarDay(yearMonthDay: synced.achievedOn) else {
                return nil
            }
            achievement = Achievement(
                achievedDay: achievedDay, judgedAt: synced.judgedAt, timeZone: synced.timeZone)
        }
        var closure: Closure?
        if let synced = goal.closure {
            guard let endedDay = CalendarDay(yearMonthDay: synced.endedOn) else { return nil }
            closure = Closure(
                endedDay: endedDay, nextGoalId: synced.nextGoalId,
                endReason: EndReason(synced.endReason))
        }
        let rests = goal.rests.compactMap(Rest.init)
        guard rests.count == goal.rests.count else { return nil }
        self.init(
            id: goal.id,
            startedDay: startedDay,
            startingWeightTrendKilograms: goal.startingWeightTrendKilograms,
            targetWeightKilograms: goal.targetWeightKilograms,
            decidedAt: goal.decidedAt,
            timeZone: goal.timeZone,
            direction: direction,
            achievement: achievement,
            deadlineConfirmation: goal.deadlineConfirmation.map {
                DeadlineConfirmation(
                    deadlineWeightTrendKilograms: $0.deadlineWeightTrendKilograms,
                    confirmedAt: $0.confirmedAt, timeZone: $0.timeZone)
            },
            closure: closure,
            rests: rests
        )
    }
}

extension Goal.Rest {
    init?(_ rest: SyncedGoal.Rest) {
        guard let startedDay = CalendarDay(yearMonthDay: rest.startedOn),
            let resumesDay = CalendarDay(yearMonthDay: rest.resumesOn)
        else { return nil }
        self.init(
            id: rest.id, startedDay: startedDay, resumesDay: resumesDay, dailyGuide: rest.dailyGuide
        )
    }
}

extension Goal.Direction {
    init?(_ direction: SyncedGoal.Direction) {
        switch direction {
        case .lose(let weightChange):
            guard let weightChange = Goal.WeightChange(weightChange) else { return nil }
            self = .lose(weightChange)
        case .gain(let weightChange):
            guard let weightChange = Goal.WeightChange(weightChange) else { return nil }
            self = .gain(weightChange)
        case .maintain:
            self = .maintain
        }
    }
}

extension Goal.WeightChange {
    init?(_ weightChange: SyncedGoal.WeightChange) {
        guard let deadlineDay = CalendarDay(yearMonthDay: weightChange.deadlineOn) else {
            return nil
        }
        self.init(deadlineDay: deadlineDay, pacePlan: Goal.PacePlan(weightChange.pacePlan))
    }
}

extension Goal.PacePlan {
    init(_ pacePlan: SyncedGoal.PacePlan) {
        switch pacePlan {
        case .gentle: self = .gentle
        case .standard: self = .standard
        case .hard: self = .hard
        case .custom: self = .custom
        }
    }
}

extension Goal.EndReason {
    init(_ endReason: SyncedGoal.EndReason) {
        switch endReason {
        case .switched: self = .switched
        case .movedToMaintenance: self = .movedToMaintenance
        }
    }
}
