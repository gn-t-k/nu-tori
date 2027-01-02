#if DEBUG
    import Foundation
    import HTTPTypes
    import OpenAPIRuntime

    extension FakeSyncServer {
        func respondToGoalEase(operationID: String, data: Data, answers: GoalSetupAnswers) throws
            -> (HTTPResponse, HTTPBody?)
        {
            let decoder = JSONDecoder()
            switch operationID {
            case Operations.OfferGoalEase.id:
                guard let ease = answers.ease else { return (HTTPResponse(status: .notFound), nil) }
                return try json(.ok, Components.Schemas.GoalEaseOptions(ease))
            case Operations.StartGoalRest.id:
                let request = try decoder.decode(
                    Operations.StartGoalRest.Input.Body.JsonPayload.self, from: data)
                guard let goal = openGoal(),
                    let rest = answers.ease?.rests.first(where: {
                        $0.days == Int(request.days)
                    })
                else { return (HTTPResponse(status: .notFound), nil) }
                let changes = [
                    SyncChange.goal(
                        goal.resting(
                            .init(
                                id: UUID(), startedOn: request.startedOn,
                                resumesOn: rest.resumesOn, dailyGuide: rest.dailyGuide),
                            until: rest.deadlineOn))
                ]
                record(changes)
                return try json(
                    .ok,
                    Components.Schemas.GoalRestStart.decided(
                        .init(
                            status: .decided,
                            changes: try changes.map(Components.Schemas.GoalDecisionChange.init))))
            case Operations.EndGoalRest.id:
                let request = try decoder.decode(
                    Operations.EndGoalRest.Input.Body.JsonPayload.self, from: data)
                guard let goal = openGoal(),
                    let rest = goal.rests.last(where: { $0.id.canonicalString == request.restId }),
                    let timeZone = TimeZone(identifier: request.timeZone),
                    let ended = try goal.endingRest(rest, at: answers.now(), in: timeZone)
                else { return (HTTPResponse(status: .notFound), nil) }
                let changes = [SyncChange.goal(ended)]
                record(changes)
                return try json(
                    .ok,
                    Components.Schemas.GoalRestEnding(
                        changes: try changes.map(Components.Schemas.GoalDecisionChange.init)))
            // swiftlint:disable:next no_default_in_switch - 操作の ID は文字列で、偽のサーバーが持たない操作が来る
            default:
                return (HTTPResponse(status: .notFound), nil)
            }
        }
    }

    extension SyncedGoal {
        fileprivate func resting(_ rest: Rest, until deadlineOn: String) -> SyncedGoal {
            replacing(rests: rests + [rest], deadlineOn: deadlineOn)
        }

        fileprivate func endingRest(_ rest: Rest, at now: Date, in timeZone: TimeZone) throws
            -> SyncedGoal?
        {
            guard let weightChange = direction.weightChange else { return nil }
            let style = Date.ISO8601FormatStyle(timeZone: .gmt).year().month().day()
            let endedOn = now.formatted(
                Date.ISO8601FormatStyle(timeZone: timeZone).year().month().day())
            let unused = try Date(rest.resumesOn, strategy: style).timeIntervalSince(
                Date(endedOn, strategy: style))
            return replacing(
                rests: rests.map {
                    $0.id == rest.id
                        ? Rest(
                            id: $0.id, startedOn: $0.startedOn, resumesOn: endedOn,
                            dailyGuide: $0.dailyGuide) : $0
                },
                deadlineOn: try Date(weightChange.deadlineOn, strategy: style)
                    .addingTimeInterval(-unused).formatted(style))
        }

        private func replacing(rests: [Rest], deadlineOn: String) -> SyncedGoal {
            SyncedGoal(
                id: id, startedOn: startedOn,
                startingWeightTrendKilograms: startingWeightTrendKilograms,
                targetWeightKilograms: targetWeightKilograms, decidedAt: decidedAt,
                timeZone: timeZone, direction: direction.with(deadlineOn: deadlineOn),
                achievement: achievement, deadlineConfirmation: deadlineConfirmation,
                closure: closure, rests: rests)
        }
    }

    extension SyncedGoal.Direction {
        fileprivate func with(deadlineOn: String) -> SyncedGoal.Direction {
            switch self {
            case .lose(let change):
                .lose(.init(deadlineOn: deadlineOn, pacePlan: change.pacePlan))
            case .gain(let change):
                .gain(.init(deadlineOn: deadlineOn, pacePlan: change.pacePlan))
            case .maintain: .maintain
            }
        }
    }

    extension Components.Schemas.GoalEaseOptions {
        fileprivate init(_ options: GoalEaseOptions) {
            self.init(
                startedOn: options.startedOn,
                currentGoal: options.currentGoal.map {
                    .init(
                        direction: $0.direction == .lose ? .lose : .gain,
                        targetWeightKg: $0.targetWeightKilograms, deadlineOn: $0.deadlineOn,
                        dailyGuide: .init($0.dailyGuide))
                },
                rests: options.rests.map {
                    .init(
                        days: Double($0.days), resumesOn: $0.resumesOn, deadlineOn: $0.deadlineOn,
                        dailyGuide: .init($0.dailyGuide))
                },
                slowerPace: options.slowerPace.map {
                    .init(
                        targetWeightKg: $0.targetWeightKilograms, deadlineOn: $0.deadlineOn,
                        dailyGuide: .init($0.dailyGuide))
                })
        }
    }
#endif
