import Foundation

struct GoalWireCoding: RecordKindWireCoding {
    let kind = Components.Schemas.RecordKindName.goal

    var writes: (any RecordKindWriteWireCoding)? { nil }

    func change(_ form: SyncChange.WireForm, recordId: String, record: some Encodable)
        -> SyncChange?
    {
        switch form {
        case .value:
            (try? record.decoded(as: SyncChange.GoalPayload.self).syncedGoal).map { .goal($0) }
        case .deletion, .absence: nil
        }
    }

    #if DEBUG
        func wire(of change: SyncChange) -> SyncChange.Wire? {
            guard case .goal(let goal) = change else { return nil }
            return .value(id: goal.id, record: SyncChange.GoalPayload(goal))
        }
    #endif
}

extension SyncChange {
    struct GoalPayload: Decodable {
        let id: String
        let startedOn: String
        let startingWeightTrendKg: Double
        let targetWeightKg: Double
        let decidedAt: Int
        let timeZone: String
        let direction: String
        let weightChange: WeightChange?
        let achievement: Achievement?
        let deadlineConfirmation: DeadlineConfirmation?
        let closure: Closure?
        let rests: [Rest]?

        struct WeightChange: Decodable {
            let deadlineOn: String
            let pacePlan: String
        }

        struct Achievement: Decodable {
            let achievedOn: String
            let judgedAt: Int
            let timeZone: String
        }

        struct DeadlineConfirmation: Decodable {
            let deadlineWeightTrendKg: Double
            let confirmedAt: Int
            let timeZone: String
        }

        struct Closure: Decodable {
            let endedOn: String
            let nextGoalId: String
            let endReason: String
        }

        struct Rest: Decodable {
            let id: String
            let startedOn: String
            let resumesOn: String
            let dailyGuide: Components.Schemas.DailyGuidePlan

            var syncedRest: SyncedGoal.Rest? {
                UUID(uuidString: id).map {
                    SyncedGoal.Rest(
                        id: $0, startedOn: startedOn, resumesOn: resumesOn,
                        dailyGuide: DailyGuidePlan(dailyGuide))
                }
            }
        }

        var syncedGoal: SyncedGoal? {
            var syncedWeightChange: SyncedGoal.WeightChange?
            if let weightChange {
                guard let pacePlan = SyncedGoal.PacePlan(rawValue: weightChange.pacePlan) else {
                    return nil
                }
                syncedWeightChange = .init(deadlineOn: weightChange.deadlineOn, pacePlan: pacePlan)
            }
            var syncedAchievement: SyncedGoal.Achievement?
            if let achievement {
                guard let timeZone = TimeZone(identifier: achievement.timeZone) else { return nil }
                syncedAchievement = .init(
                    achievedOn: achievement.achievedOn,
                    judgedAt: Date(millisecondsSince1970: achievement.judgedAt),
                    timeZone: timeZone)
            }
            var syncedDeadlineConfirmation: SyncedGoal.DeadlineConfirmation?
            if let deadlineConfirmation {
                guard let timeZone = TimeZone(identifier: deadlineConfirmation.timeZone) else {
                    return nil
                }
                syncedDeadlineConfirmation = .init(
                    deadlineWeightTrendKilograms: deadlineConfirmation.deadlineWeightTrendKg,
                    confirmedAt: Date(millisecondsSince1970: deadlineConfirmation.confirmedAt),
                    timeZone: timeZone)
            }
            var syncedClosure: SyncedGoal.Closure?
            if let closure {
                guard let nextGoalId = UUID(uuidString: closure.nextGoalId),
                    let endReason = SyncedGoal.EndReason(rawValue: closure.endReason)
                else { return nil }
                syncedClosure = .init(
                    endedOn: closure.endedOn, nextGoalId: nextGoalId, endReason: endReason)
            }
            let syncedRests = (rests ?? []).compactMap(\.syncedRest)
            guard syncedRests.count == rests?.count ?? 0, let id = UUID(uuidString: id),
                let timeZone = TimeZone(identifier: timeZone),
                let direction = SyncedGoal.Direction(
                    serverName: direction, weightChange: syncedWeightChange)
            else {
                return nil
            }
            return SyncedGoal(
                id: id,
                startedOn: startedOn,
                startingWeightTrendKilograms: startingWeightTrendKg,
                targetWeightKilograms: targetWeightKg,
                decidedAt: Date(millisecondsSince1970: decidedAt),
                timeZone: timeZone,
                direction: direction,
                achievement: syncedAchievement,
                deadlineConfirmation: syncedDeadlineConfirmation,
                closure: syncedClosure,
                rests: syncedRests
            )
        }
    }
}

#if DEBUG
    extension SyncChange.GoalPayload: Encodable {
        fileprivate init(_ goal: SyncedGoal) {
            self.init(
                id: goal.id.canonicalString,
                startedOn: goal.startedOn,
                startingWeightTrendKg: goal.startingWeightTrendKilograms,
                targetWeightKg: goal.targetWeightKilograms,
                decidedAt: goal.decidedAt.millisecondsSince1970,
                timeZone: goal.timeZone.identifier,
                direction: goal.direction.serverName,
                weightChange: goal.direction.weightChange.map {
                    .init(deadlineOn: $0.deadlineOn, pacePlan: $0.pacePlan.rawValue)
                },
                achievement: goal.achievement.map {
                    .init(
                        achievedOn: $0.achievedOn, judgedAt: $0.judgedAt.millisecondsSince1970,
                        timeZone: $0.timeZone.identifier)
                },
                deadlineConfirmation: goal.deadlineConfirmation.map {
                    .init(
                        deadlineWeightTrendKg: $0.deadlineWeightTrendKilograms,
                        confirmedAt: $0.confirmedAt.millisecondsSince1970,
                        timeZone: $0.timeZone.identifier)
                },
                closure: goal.closure.map {
                    .init(
                        endedOn: $0.endedOn, nextGoalId: $0.nextGoalId.canonicalString,
                        endReason: $0.endReason.rawValue)
                },
                rests: goal.rests.isEmpty
                    ? nil
                    : goal.rests.map {
                        .init(
                            id: $0.id.canonicalString, startedOn: $0.startedOn,
                            resumesOn: $0.resumesOn, dailyGuide: .init($0.dailyGuide))
                    }
            )
        }
    }
    extension SyncChange.GoalPayload.WeightChange: Encodable {}
    extension SyncChange.GoalPayload.Achievement: Encodable {}
    extension SyncChange.GoalPayload.DeadlineConfirmation: Encodable {}
    extension SyncChange.GoalPayload.Closure: Encodable {}
    extension SyncChange.GoalPayload.Rest: Encodable {}
#endif
