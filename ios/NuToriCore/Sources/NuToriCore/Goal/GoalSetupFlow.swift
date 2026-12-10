public import Foundation
public import NuToriAPI
public import Observation

@MainActor
@Observable
public final class GoalSetupFlow {
    public init(
        start: GoalSetupStart,
        client: NuToriAPIClient,
        records: any GoalSetupRecords,
        health: GoalSetupHealthReader,
        timeZone: @escaping @Sendable () -> TimeZone,
        now: @escaping @Sendable () -> Date,
        wait: @escaping @Sendable (Duration) async throws -> Void,
        errorReporting: any ErrorReportingSession,
        observe: @escaping @MainActor (GoalSetupObservation) -> Void
    ) {
        self.start = start
        self.client = client
        self.records = records
        self.health = health
        self.timeZone = timeZone
        self.now = now
        self.wait = wait
        self.errorReporting = errorReporting
        self.observe = observe
        let choices = GoalDeadlineChoices(
            startDay: start.startDay(today: CalendarDay(containing: now(), in: timeZone())))
        deadlineChoices = choices
        deadline = choices.initialDay
    }

    public internal(set) var isOpen = false
    public private(set) var direction: GoalSetupDirection?
    public internal(set) var deadline: CalendarDay
    public internal(set) var deadlineChoices: GoalDeadlineChoices
    public internal(set) var missingValues: GoalSetupMissingValues?
    public var proposals: GoalProposals? {
        switch proposalsState {
        case .received(let proposals): proposals
        case .notReceived, .unreachable: nil
        }
    }
    public internal(set) var selectedPace: GoalProposals.Pace?
    public internal(set) var customTargetWeight: CustomTargetWeight?
    public internal(set) var decision: Decision = .idle
    public internal(set) var unreachableRequest: UnreachableRequest?
    public internal(set) var showsRecalculated = false

    public internal(set) var submittedBody: GoalSetupBody?

    public var usedValues: GoalSetupUsedValues? {
        guard let proposals else { return nil }
        switch proposals.expenditureSource {
        case .backCalculated:
            return .backCalculated(expenditureKilocalories: proposals.expenditureKilocalories)
        case .formula:
            return submittedBody.map {
                .formula($0, weightKilograms: proposals.startingWeightTrendKilograms)
            }
        case .current:
            return .current(expenditureKilocalories: proposals.expenditureKilocalories)
        }
    }

    public var pastWeightRecordDay: CalendarDay? {
        guard let proposals, let day = CalendarDay(yearMonthDay: proposals.lastWeightRecordedOn),
            day < CalendarDay(containing: now(), in: timeZone())
        else { return nil }
        return day
    }

    public var page: GoalSetupPage {
        switch position {
        case .direction: .direction
        case .deadline: .deadline
        case .missingValues: .missingValues
        case .custom: .customTargetWeight
        case .final: finalPage
        }
    }

    public var progress: Progress {
        let steps = steps
        let current = position == .custom ? .final : position
        return Progress(count: steps.count, index: steps.firstIndex(of: current) ?? 0)
    }

    public var hasProgress: Bool {
        direction != nil && decision != .decided
    }

    public var isRestart: Bool {
        !start.isFirst
    }

    public struct Progress: Sendable, Equatable {
        public let count: Int
        public let index: Int

        public init(count: Int, index: Int) {
            self.count = count
            self.index = index
        }
    }

    public enum Decision: Sendable, Equatable {
        case idle
        case deciding
        case decided
    }

    public enum UnreachableRequest: Sendable, Equatable {
        case customTargetWeight
        case decision
    }

    public func open(from entry: GoalSetupObservation.Entry) {
        guard !isOpen else { return }
        observe(.opened(entry: entry, isRestart: isRestart, resumed: hasProgress))
        isOpen = true
    }

    public func close() {
        guard isOpen else { return }
        isOpen = false
        observe(.closed(page: observedPage))
    }

    public func chooseDirection(_ direction: GoalSetupDirection) async {
        self.direction = direction
        clearProposals()
        reportedUnavailable = false
        position =
            switch direction {
            case .lose, .gain: .deadline
            case .maintain: needsMissingValues ? .missingValues : .final
            }
        guard needsPreview else {
            previewRequest.invalidate()
            preview = .notNeeded
            await fetchProposalsIfReady()
            return
        }
        await runPreview()
    }

    public func chooseDeadline(_ day: CalendarDay) {
        guard deadlineChoices.contains(day), day != deadline else { return }
        deadline = day
        clearProposals()
    }

    public func proceedFromDeadline() async {
        guard position == .deadline else { return }
        position = needsMissingValues ? .missingValues : .final
        await previewRequest.task?.value
        await fetchProposalsIfReady()
    }

    public func enterMissingValues(_ entry: GoalSetupMissingValues.Entry) {
        missingValues = missingValues?.entering(entry)
    }

    public func proceedFromMissingValues() async {
        guard position == .missingValues, let missingValues, let body = missingValues.body,
            missingValues.isComplete
        else { return }
        submittedBody = body
        clearProposals()
        position = .final
        await runPreview()
    }

    public func goBack() {
        unreachableRequest = nil
        switch position {
        case .direction:
            return
        case .custom:
            position = .final
        case .deadline, .missingValues, .final:
            let steps = steps
            guard let index = steps.firstIndex(of: position), index > 0 else {
                position = .direction
                return
            }
            position = steps[index - 1]
        }
    }

    public func reviseMissingValues() {
        guard needsMissingValues, position == .final || position == .custom else { return }
        unreachableRequest = nil
        position = .missingValues
    }

    public func retry() async {
        switch unreachableRequest {
        case .customTargetWeight:
            unreachableRequest = nil
            await assessCustomTargetWeight()
            return
        case .decision:
            unreachableRequest = nil
            await decide()
            return
        case nil:
            break
        }
        guard case .stopped = page else { return }
        if case .unreachable = preview {
            await runPreview()
        } else {
            proposalsState = .notReceived
            await fetchProposalsIfReady()
        }
    }

    public func chooseMaintainInstead() async {
        await chooseDirection(.maintain)
    }

    let start: GoalSetupStart
    let client: NuToriAPIClient
    let records: any GoalSetupRecords
    let health: GoalSetupHealthReader
    let timeZone: @Sendable () -> TimeZone
    let now: @Sendable () -> Date
    let wait: @Sendable (Duration) async throws -> Void
    let errorReporting: any ErrorReportingSession
    let observe: @MainActor (GoalSetupObservation) -> Void

    var position = Position.direction
    var preview = PreviewState.notRequested
    var backCalculation = BackCalculation.unknown
    var proposalsState = ProposalsState.notReceived
    var preUseEnergyIntakes: [CalendarDay: Double]?
    var hasAskedAuthorization = false
    var hasRecordedCurrentWeight = false
    var rejectedCustomTargetWeightCount = 0
    var hasRecalculated = false
    private var reportedUnavailable = false
    let decisionRequestId = UUID()
    var previewRequest = LatestRequest()
    var proposalsRequest = LatestRequest()
    var assessmentRequest = LatestRequest()

    enum Position: Equatable {
        case direction
        case deadline
        case missingValues
        case final
        case custom
    }

    enum ProposalsState: Equatable {
        case notReceived
        case received(GoalProposals)
        case unreachable
    }

    enum BackCalculation: Equatable {
        case unknown
        case possible
        case impossible

        var needsBodyData: Bool {
            self == .impossible
        }

        var observed: Bool? {
            switch self {
            case .unknown: nil
            case .possible: true
            case .impossible: false
            }
        }
    }

    enum PreviewState: Equatable {
        case notRequested
        case notNeeded
        case inFlight
        case answered(GoalSetupPreview)
        case unreachable
    }

    var isFirst: Bool {
        start.isFirst
    }

    private var needsPreview: Bool {
        isFirst || direction == .lose
    }

    var needsMissingValues: Bool {
        isFirst && backCalculation.needsBodyData
    }

    var isLoseRefused: Bool {
        guard direction == .lose else { return false }
        if case .answered(let answer) = preview, answer.canOfferLoseProposals == false {
            return true
        }
        if case .received(let proposals) = proposalsState, proposals.offersNothing {
            return true
        }
        return false
    }

    var isRefusedBeforeDeadline: Bool {
        isLoseRefused && !needsMissingValues
    }

    private var steps: [Position] {
        var steps: [Position] = [.direction]
        if direction != .maintain, !isRefusedBeforeDeadline {
            steps.append(.deadline)
        }
        if needsMissingValues {
            steps.append(.missingValues)
        }
        steps.append(.final)
        return steps
    }

    private var finalPage: GoalSetupPage {
        if isLoseRefused {
            return .loseUnavailable
        }
        switch preview {
        case .unreachable:
            return .stopped(
                backCalculation == .unknown && isFirst ? .beforeMissingValues : .beforeProposals)
        case .notRequested, .inFlight:
            if isFirst, backCalculation == .unknown {
                return .awaitingPreview
            }
        case .notNeeded, .answered:
            break
        }
        if proposalsState == .unreachable {
            return .stopped(.beforeProposals)
        }
        return direction == .maintain ? .maintenance : .proposals
    }

    private var observedPage: GoalSetupObservation.Page {
        switch page {
        case .direction: .direction
        case .deadline: .deadline
        case .awaitingPreview: .awaitingPreview
        case .stopped: .stopped
        case .missingValues: .missingValues
        case .proposals: .proposals
        case .customTargetWeight: .customTargetWeight
        case .maintenance: .maintenance
        case .loseUnavailable: .loseUnavailable
        }
    }

    var inputs: GoalSetupInputs {
        GoalSetupInputs(
            timeZone: timeZone(),
            preUseEnergyIntakes: isFirst
                ? Dictionary(
                    uniqueKeysWithValues: (preUseEnergyIntakes ?? [:]).map {
                        ($0.key.yearMonthDay, $0.value)
                    }) : nil,
            body: submittedBody)
    }

    func reportUnavailableIfNeeded() {
        guard isLoseRefused, !reportedUnavailable else { return }
        reportedUnavailable = true
        observe(.plansUnavailable(canBackCalculate: backCalculation.observed))
    }

    func answered<Answer: Sendable & Equatable>(_ result: GoalSetupResult<Answer>) async
        -> Answer?
    {
        switch result {
        case .answered(let answer):
            return answer
        case .sessionExpired, .rateLimited:
            return nil
        case .badRequest, .unprocessable:
            await errorReporting.report(.goalSetupRequest, cause: nil)
            return nil
        }
    }
}
