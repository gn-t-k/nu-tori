public import Foundation
public import NuToriAPI
public import Observation

@MainActor
@Observable
public final class GoalEaseFlow {
    public init(
        client: NuToriAPIClient,
        records: any GoalSetupRecords,
        timeZone: @escaping @Sendable () -> TimeZone,
        errorReporting: any ErrorReportingSession
    ) {
        self.client = client
        self.records = records
        self.timeZone = timeZone
        self.errorReporting = errorReporting
    }

    public private(set) var stage = Stage.closed
    public private(set) var ending = Ending.idle

    public enum Stage: Sendable, Equatable {
        case closed
        case loading
        case unreachable
        case unavailable(UnavailableReason)
        case choosing(GoalEaseOffer)
        case deciding(GoalEaseOffer)
        case undecided(GoalEaseOffer)
    }

    public enum UnavailableReason: Sendable, Equatable {
        case deadlineTooClose
        case goalNotEasable
    }

    public enum Ending: Sendable, Equatable {
        case idle
        case ending
        case failed
    }

    public func select(_ id: GoalEaseOffer.Choice.ID) {
        switch stage {
        case .choosing(let offer), .undecided(let offer):
            stage = .choosing(offer.selecting(id))
        case .closed, .loading, .unreachable, .unavailable, .deciding:
            break
        }
    }

    public func decide() async {
        switch stage {
        case .choosing(let offer), .undecided(let offer):
            stage = .deciding(offer)
            await sendDecision(offer)
        case .closed, .loading, .unreachable, .unavailable, .deciding:
            break
        }
    }

    public func reload() async {
        guard stage == .unreachable else { return }
        await load(keeping: nil)
    }

    public func close() {
        guard !isDeciding else { return }
        discard()
    }

    public func endRest(id: UUID) async {
        guard ending != .ending else { return }
        ending = .ending
        let changes = await answer { client, timeZone in
            try await client.endGoalRest(id: id, timeZone: timeZone)
        }
        guard let changes else {
            ending = .failed
            return
        }
        await apply(changes)
        discard()
        ending = .idle
    }

    func open() async {
        guard stage == .closed else { return }
        await load(keeping: nil)
    }

    func discard() {
        loading = nil
        sentRequest = nil
        stage = .closed
    }

    var isDeciding: Bool {
        if case .deciding = stage { true } else { false }
    }

    private func load(keeping previous: GoalEaseOffer.Choice?) async {
        let id = UUID()
        loading = id
        stage = .loading
        let options = await answer { client, timeZone in
            try await client.goalEaseOptions(timeZone: timeZone)
        }
        guard loading == id else { return }
        loading = nil
        guard let options else {
            stage = .unreachable
            return
        }
        show(options, keeping: previous)
    }

    private func show(_ options: GoalEaseOptions, keeping previous: GoalEaseOffer.Choice?) {
        stage =
            GoalEaseOffer(options, keeping: previous).map { .choosing($0) }
            ?? .unavailable(
                options.currentGoal == nil ? .goalNotEasable : .deadlineTooClose)
    }

    private func sendDecision(_ offer: GoalEaseOffer) async {
        let request = request(for: offer)
        switch offer.selected.plan {
        case .rest(let rest, _):
            let answer = await answer { client, timeZone in
                try await client.startGoalRest(
                    rest, startedOn: request.startedOn, requestId: request.id, timeZone: timeZone)
            }
            guard stage == .deciding(offer) else { return }
            switch answer {
            case nil: stage = .undecided(offer)
            case .decided(let changes)?: await finish(changes)
            case .recalculated(let options)?: show(options, keeping: offer.selected)
            }
        case .slowerPace(let slowerPace):
            let decision = GoalDecisionRequest(
                requestId: request.id, startedOn: request.startedOn,
                choice: .custom(
                    direction: offer.currentGoal.direction, deadlineOn: slowerPace.deadlineOn,
                    targetWeightKilograms: slowerPace.targetWeightKilograms),
                shownTargetWeightKilograms: slowerPace.targetWeightKilograms,
                shownDailyGuide: slowerPace.dailyGuide, rejectedCustomTargetWeightCount: 0)
            let answer = await answer { client, timeZone in
                try await client.decideGoal(
                    decision,
                    inputs: GoalSetupInputs(
                        timeZone: timeZone, preUseEnergyIntakes: nil, body: nil))
            }
            guard stage == .deciding(offer) else { return }
            switch answer {
            case nil: stage = .undecided(offer)
            case .decided(let changes)?: await finish(changes)
            case .recalculated?, .customTargetWeightRejected?:
                await load(keeping: offer.selected)
            }
        }
    }

    private func finish(_ changes: [SyncChange]) async {
        await apply(changes)
        discard()
        ending = .idle
    }

    private func apply(_ changes: [SyncChange]) async {
        do {
            try await records.applyGoalDecision(changes)
        } catch {
            await errorReporting.report(error, as: .cacheSave)
        }
    }

    private func answer<Answer: Sendable & Equatable>(
        _ send: (NuToriAPIClient, TimeZone) async throws -> GoalSetupResult<Answer>
    ) async -> Answer? {
        do {
            switch try await send(client, timeZone()) {
            case .answered(let answer):
                return answer
            case .sessionExpired, .rateLimited:
                return nil
            case .badRequest, .unprocessable:
                await errorReporting.report(.goalSetupRequest, cause: nil)
                return nil
            }
        } catch {
            await errorReporting.report(error, as: .goalSetupRequest)
            return nil
        }
    }

    private func request(for offer: GoalEaseOffer) -> SentRequest {
        if let sentRequest, sentRequest.choice == offer.selected,
            sentRequest.startedOn == offer.startedOn
        {
            return sentRequest
        }
        let request = SentRequest(id: UUID(), choice: offer.selected, startedOn: offer.startedOn)
        sentRequest = request
        return request
    }

    private struct SentRequest {
        let id: UUID
        let choice: GoalEaseOffer.Choice
        let startedOn: String
    }

    private let client: NuToriAPIClient
    private let records: any GoalSetupRecords
    private let timeZone: @Sendable () -> TimeZone
    private let errorReporting: any ErrorReportingSession
    private var loading: UUID?
    private var sentRequest: SentRequest?
}
