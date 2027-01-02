public import Foundation

extension NuToriAPIClient {
    public func goalEaseOptions(timeZone: TimeZone) async throws -> GoalSetupResult<GoalEaseOptions>
    {
        let output = try await client.offerGoalEase(
            body: .json(.init(timeZone: timeZone.identifier)))
        switch output {
        case .ok(let ok): return .answered(GoalEaseOptions(try ok.body.json))
        case .badRequest(let response): return .badRequest(code: try response.body.json.code)
        case .unprocessableContent(let response):
            return .unprocessable(code: try response.body.json.code)
        case .unauthorized: return .sessionExpired
        case .tooManyRequests: return .rateLimited
        case .undocumented(let statusCode, _): throw UndocumentedStatusError(statusCode: statusCode)
        }
    }

    public func startGoalRest(
        _ rest: GoalEaseOptions.Rest, startedOn: String, requestId: UUID, timeZone: TimeZone
    ) async throws -> GoalSetupResult<GoalRestStart> {
        let output = try await client.startGoalRest(
            body: .json(
                .init(
                    timeZone: timeZone.identifier,
                    requestId: requestId.canonicalString,
                    startedOn: startedOn,
                    days: Double(rest.days),
                    shown: .init(
                        deadlineOn: rest.deadlineOn, dailyGuide: .init(rest.dailyGuide)))))
        switch output {
        case .ok(let ok):
            switch try ok.body.json {
            case .decided(let decided):
                return .answered(.decided(decided.changes.map(SyncChange.init)))
            case .recalculated(let recalculated):
                return .answered(.recalculated(GoalEaseOptions(recalculated.options)))
            }
        case .badRequest(let response): return .badRequest(code: try response.body.json.code)
        case .unprocessableContent(let response):
            return .unprocessable(code: try response.body.json.code)
        case .unauthorized: return .sessionExpired
        case .tooManyRequests: return .rateLimited
        case .undocumented(let statusCode, _): throw UndocumentedStatusError(statusCode: statusCode)
        }
    }

    public func endGoalRest(id: UUID, timeZone: TimeZone) async throws
        -> GoalSetupResult<[SyncChange]>
    {
        let output = try await client.endGoalRest(
            body: .json(.init(timeZone: timeZone.identifier, restId: id.canonicalString)))
        switch output {
        case .ok(let ok): return .answered(try ok.body.json.changes.map(SyncChange.init))
        case .badRequest(let response): return .badRequest(code: try response.body.json.code)
        case .unprocessableContent(let response):
            return .unprocessable(code: try response.body.json.code)
        case .unauthorized: return .sessionExpired
        case .tooManyRequests: return .rateLimited
        case .undocumented(let statusCode, _): throw UndocumentedStatusError(statusCode: statusCode)
        }
    }
}

extension GoalEaseOptions {
    fileprivate init(_ wire: Components.Schemas.GoalEaseOptions) {
        self.init(
            startedOn: wire.startedOn,
            currentGoal: wire.currentGoal.map {
                CurrentGoal(
                    direction: GoalProposals.Direction($0.direction),
                    targetWeightKilograms: $0.targetWeightKg, deadlineOn: $0.deadlineOn,
                    dailyGuide: DailyGuidePlan($0.dailyGuide))
            },
            rests: wire.rests.map {
                Rest(
                    days: Int($0.days), resumesOn: $0.resumesOn, deadlineOn: $0.deadlineOn,
                    dailyGuide: DailyGuidePlan($0.dailyGuide))
            },
            slowerPace: wire.slowerPace.map {
                SlowerPace(
                    targetWeightKilograms: $0.targetWeightKg, deadlineOn: $0.deadlineOn,
                    dailyGuide: DailyGuidePlan($0.dailyGuide))
            })
    }
}

extension GoalProposals.Direction {
    fileprivate init(_ wire: Components.Schemas.GoalEaseOptions.CurrentGoalPayload.DirectionPayload)
    {
        switch wire {
        case .lose: self = .lose
        case .gain: self = .gain
        }
    }
}
