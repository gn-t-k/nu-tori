#if DEBUG
    public import Foundation
    public import HTTPTypes
    public import OpenAPIRuntime
    import Synchronization

    public final class FakeSyncServer: ClientTransport, Sendable {
        public static let sessionToken = "stub-session"
        public static let accountId = "stub-account"

        let scenario: Scenario
        private let writePolicies: [Components.Schemas.RecordKindName: WritePolicy]
        private let ledger: Mutex<Ledger>

        public init(_ scenario: Scenario) {
            self.scenario = scenario
            writePolicies = Dictionary(
                uniqueKeysWithValues: scenario.writePolicies.map { name, policy in
                    guard let kind = Components.Schemas.RecordKindName(rawValue: name) else {
                        preconditionFailure("サーバーの知らない記録の種類 \(name) に方針を置いた")
                    }
                    return (kind, policy)
                })
            var ledger = Ledger()
            for record in scenario.records {
                ledger.put(record)
            }
            self.ledger = Mutex(ledger)
        }

        @concurrent public func send(
            _ request: HTTPRequest,
            body: HTTPBody?,
            baseURL: URL,
            operationID: String
        ) async throws -> (HTTPResponse, HTTPBody?) {
            switch scenario.connection {
            case .online:
                break
            case .offline:
                throw URLError(.notConnectedToInternet)
            case .appBuildUnsupported:
                return (
                    HTTPResponse(status: .init(code: AppBuildVerdict.unsupportedStatusCode)), nil
                )
            }
            switch operationID {
            case Operations.CreateSession.id:
                return try json(
                    .created,
                    Operations.CreateSession.Output.Created.Body.JsonPayload(
                        sessionToken: Self.sessionToken, accountId: Self.accountId))
            case Operations.DeleteAccount.id:
                return (HTTPResponse(status: scenario.accountDeletion.status), nil)
            case Operations.PushSyncWrites.id:
                guard let writes = try await sentWrites(body) else {
                    return (HTTPResponse(status: .badRequest), nil)
                }
                return try json(.ok, try push(writes))
            case Operations.PullSyncChanges.id:
                guard Self.namesDeviceCanonically(request) else {
                    return (HTTPResponse(status: .badRequest), nil)
                }
                return try json(.ok, try await pull(request))
            case Operations.PullSyncHistory.id:
                return try json(.ok, try pullHistory(request))
            case Operations.PreviewGoalSetup.id, Operations.ProposeGoals.id,
                Operations.AssessCustomTargetWeight.id, Operations.DecideGoal.id,
                Operations.OfferGoalEase.id, Operations.StartGoalRest.id, Operations.EndGoalRest.id:
                return try await respondToGoalSetup(operationID: operationID, body: body)
            case Operations.IssueAppAccountToken.id:
                return try await issueAppAccountToken()
            case Operations.ReportSubscriptionTransaction.id:
                return try linkSubscriptionTransaction()
            // swiftlint:disable:next no_default_in_switch - 操作の ID は文字列で、偽のサーバーが持たない操作が来る
            default:
                return (HTTPResponse(status: .notFound), nil)
            }
        }

        public struct Scenario: Sendable {
            public let records: [SyncChange]
            public let startedOn: String
            public let connection: Connection
            public let pull: Pull
            public let historyPageSize: Int
            public let writePolicies: [String: WritePolicy]
            public let accountDeletion: AccountDeletion
            public let estimatedDishes: @Sendable (UUID) -> [SyncChange]
            public let estimateDish: @Sendable (_ dishId: UUID, _ name: String) -> DishEstimate?
            public let estimateIngredient:
                @Sendable (_ dishId: UUID, _ name: String, _ amount: String?) -> IngredientEstimate
            public let mealEstimation: MealEstimation
            public let failedMealEstimations: Int
            public let maximumMealEstimationRetries: Int
            public let mealEstimationRetryableAt: Date?
            public let answerSentText: @Sendable (_ body: String) -> SentTextAnswer?
            public let answerPhotos: @Sendable (_ caption: String?) -> String?
            public let sentTextAnswerPulls: Int
            public let goalSetup: GoalSetupAnswers?
            public let subscription: SubscriptionAnswers?
            public let appAccountToken: AppAccountToken
            public let learnsUsualDishes: Bool
            public let mealFeedback: String?
            public let readPersonalNote: @Sendable (_ body: String) -> PersonalNoteFinding?

            public init(
                records: [SyncChange],
                startedOn: String,
                connection: Connection = .online,
                pull: Pull = .answers,
                historyPageSize: Int = 500,
                writePolicies: [String: WritePolicy] = [:],
                accountDeletion: AccountDeletion = .deletes,
                estimatedDishes: @escaping @Sendable (UUID) -> [SyncChange] = { _ in [] },
                estimateDish:
                    @escaping @Sendable (_ dishId: UUID, _ name: String) -> DishEstimate? =
                    { _, _ in nil },
                estimateIngredient:
                    @escaping @Sendable (_ dishId: UUID, _ name: String, _ amount: String?) ->
                    IngredientEstimate = { _, _, _ in .fails },
                mealEstimation: MealEstimation = .afterPulls(1),
                failedMealEstimations: Int = 0,
                maximumMealEstimationRetries: Int = 3,
                mealEstimationRetryableAt: Date? = nil,
                answerSentText: @escaping @Sendable (_ body: String) -> SentTextAnswer? = { _ in nil
                },
                answerPhotos: @escaping @Sendable (_ caption: String?) -> String? = { _ in nil },
                sentTextAnswerPulls: Int = 1,
                goalSetup: GoalSetupAnswers? = nil,
                subscription: SubscriptionAnswers? = nil,
                appAccountToken: AppAccountToken = .issues,
                learnsUsualDishes: Bool = false,
                mealFeedback: String? = nil,
                readPersonalNote:
                    @escaping @Sendable (_ body: String) -> PersonalNoteFinding? = { _ in nil }
            ) {
                if case .afterPulls(let pulls) = mealEstimation {
                    precondition(pulls >= 1, "推定を終えるまでの取得は1回以上")
                }
                precondition(sentTextAnswerPulls >= 1, "送った文章に答えるまでの取得は1回以上")
                self.records = records
                self.startedOn = startedOn
                self.connection = connection
                self.pull = pull
                self.historyPageSize = historyPageSize
                self.writePolicies = writePolicies
                self.accountDeletion = accountDeletion
                self.estimatedDishes = estimatedDishes
                self.estimateDish = estimateDish
                self.estimateIngredient = estimateIngredient
                self.mealEstimation = mealEstimation
                self.failedMealEstimations = failedMealEstimations
                self.maximumMealEstimationRetries = maximumMealEstimationRetries
                self.mealEstimationRetryableAt = mealEstimationRetryableAt
                self.answerSentText = answerSentText
                self.answerPhotos = answerPhotos
                self.sentTextAnswerPulls = sentTextAnswerPulls
                self.goalSetup = goalSetup
                self.subscription = subscription
                self.appAccountToken = appAccountToken
                self.learnsUsualDishes = learnsUsualDishes
                self.mealFeedback = mealFeedback
                self.readPersonalNote = readPersonalNote
            }
        }

        public enum MealEstimation: Sendable {
            case afterPulls(Int)
            case afterEatenAtCorrected
        }

        public enum SentTextAnswer: Sendable {
            case meal(replyAsConversation: String)
            case reply(String)
            case replyCorrectingMeals(
                String, mealIds: [UUID], [MealCorrection], changes: [SyncChange])
            case failsThenReply(String)
        }

        public enum PersonalNoteFinding: Sendable {
            case adds(String)
            case removes(String)
            case asks(String)
        }

        public struct DishEstimate: Sendable {
            public let quantity: SyncedDish.Quantity
            public let ingredients: [SyncedIngredient]

            public init(quantity: SyncedDish.Quantity, ingredients: [SyncedIngredient]) {
                self.quantity = quantity
                self.ingredients = ingredients
            }
        }

        public enum IngredientEstimate: Sendable {
            case adds(SyncedIngredient)
            case fails
            case keepsWaiting
        }

        public enum Connection: Sendable {
            case online
            case offline
            case appBuildUnsupported
        }

        public enum AppAccountToken: Sendable {
            case issues
            case hangs
        }

        public enum Pull: Sendable {
            case answers
            case hangs
        }

        public enum WritePolicy: Sendable {
            case apply
            case reject
            case unreachable
        }

        public enum AccountDeletion: Sendable {
            case deletes
            case rateLimited
            case sessionExpired

            fileprivate var status: HTTPResponse.Status {
                switch self {
                case .deletes: .noContent
                case .rateLimited: .tooManyRequests
                case .sessionExpired: .unauthorized
                }
            }
        }

        private func sentWrites(_ body: HTTPBody?) async throws -> [SyncWrite]? {
            guard let body else { throw MissingBodyError() }
            do {
                return try SentSyncWrites(json: try await Data(collecting: body, upTo: 1_048_576))
                    .writes
            } catch is SentSyncWrites.NonCanonicalIdError {
                return nil
            }
        }

        private func push(_ writes: [SyncWrite]) throws
            -> Operations.PushSyncWrites.Output.Ok.Body.JsonPayload
        {
            let rejects = try writes.map { write in
                switch writePolicies[write.recordKey.kind] ?? .apply {
                case .apply: false
                case .reject: true
                case .unreachable: throw URLError(.notConnectedToInternet)
                }
            }
            let results = try ledger.withLock { ledger in
                let outcomes = zip(writes, rejects).map { write, rejected in
                    rejected
                        ? .rejected(.outOfRange) : ledger.apply(write, scenario: scenario)
                }
                return try zip(writes, outcomes).map { write, outcome in
                    switch outcome {
                    case .applied:
                        Components.Schemas.SyncWriteResult(
                            writeId: write.writeId.canonicalString, result: "applied")
                    case .rejected(let reason):
                        Components.Schemas.SyncWriteResult(
                            writeId: write.writeId.canonicalString, result: "rejected",
                            rejectionReason: reason.serverName,
                            current: try .init(ledger.current(of: write.recordKey)))
                    }
                }
            }
            return .init(results: results)
        }

        private func pull(_ request: HTTPRequest) async throws
            -> Operations.PullSyncChanges.Output.Ok.Body.JsonPayload
        {
            switch scenario.pull {
            case .hangs:
                try await Task.sleep(for: .seconds(60))
                throw URLError(.timedOut)
            case .answers:
                let afterSequence = Self.afterSequence(of: request)
                let entries = ledger.withLock {
                    $0.pull(after: afterSequence, scenario: scenario)
                }
                return .init(
                    changes: try entries.map {
                        try Components.Schemas.SyncChange($0.change, sequence: $0.sequence)
                    },
                    hasMore: false,
                    nextAfterSequence: entries.last?.sequence ?? afterSequence,
                    startedOn: scenario.startedOn
                )
            }
        }

        private func pullHistory(_ request: HTTPRequest) throws
            -> Operations.PullSyncHistory.Output.Ok.Body.JsonPayload
        {
            let kinds = Self.queryValues(request, "kinds")
            let before = Self.query(request, "beforeSequence").flatMap(Int.init) ?? .max
            let entries = ledger.withLock { $0.history(of: kinds, before: before) }
            let page = entries.prefix(scenario.historyPageSize)
            return .init(
                changes: try page.map {
                    try Components.Schemas.SyncChange($0.change, sequence: $0.sequence)
                },
                nextBeforeSequence: page.count < entries.count ? page.last?.sequence : nil,
                newestSequence: ledger.withLock { $0.newestSequence },
                completeFrom: nil,
                startedOn: scenario.startedOn
            )
        }

        private static func afterSequence(of request: HTTPRequest) -> Int {
            query(request, "afterSequence").flatMap(Int.init) ?? 0
        }

        private static func namesDeviceCanonically(_ request: HTTPRequest) -> Bool {
            query(request, "deviceId").flatMap(UUID.init(canonicalString:)) != nil
        }

        private static func query(_ request: HTTPRequest, _ name: String) -> String? {
            URLComponents(string: request.path ?? "")?.queryItems?.first { $0.name == name }?.value
        }

        private static func queryValues(_ request: HTTPRequest, _ name: String) -> [String] {
            (URLComponents(string: request.path ?? "")?.queryItems ?? [])
                .filter { $0.name == name }.compactMap(\.value)
        }

        func openGoal() -> SyncedGoal? {
            ledger.withLock { $0.openGoal }
        }

        func record(_ changes: [SyncChange]) {
            ledger.withLock { ledger in
                for change in changes {
                    ledger.put(change)
                }
            }
        }

        func json(_ status: HTTPResponse.Status, _ payload: some Encodable) throws -> (
            HTTPResponse, HTTPBody?
        ) {
            var response = HTTPResponse(status: status)
            response.headerFields[.contentType] = "application/json"
            return (response, HTTPBody(try JSONEncoder().encode(payload)))
        }

        struct MissingBodyError: Error {}

        struct RecordKey: Hashable {
            let kind: Components.Schemas.RecordKindName
            let id: String
        }

        private struct Ledger {
            private(set) var newestSequence = 0
            private var entries: [RecordKey: Entry] = [:]
            private var estimatingMeals: [EstimatingMeal] = []
            private var eatenAtCorrectedMealIds: Set<UUID> = []
            private var mealEstimationRetries: [UUID: Int] = [:]
            private var estimatingDishIds: [UUID] = []
            private var ingredientAdditions: [UUID: IngredientAdditionRequest] = [:]
            private var awaitingSentTexts: [UUID: Int] = [:]
            private var photoReplies: [UUID: String] = [:]
            private var mealIdsRecordedFromConversation: Set<UUID> = []
            private var failedSentTextIds: Set<UUID> = []
            private var sentTextIdsAwaitingPersonalNoteReading: [UUID] = []
            private var mealIdsAwaitingFeedback: [UUID] = []
            private var hasAskedMealFeedbackSetting = false
            private var dishesBeforeCorrection: [UUID: [DishRecords]] = [:]

            struct Entry {
                let sequence: Int
                let change: SyncChange
            }

            struct DishRecords {
                let dish: SyncedDish
                let ingredients: [SyncedIngredient]
            }

            struct IngredientAdditionRequest {
                let amount: String?
                let statusBefore: SyncedDishEstimationStatus.Status
            }

            struct EstimatingMeal {
                let mealId: UUID
                let remaining: MealEstimation

                func pulled(eatenAtCorrected: Bool) -> EstimatingMeal? {
                    switch remaining {
                    case .afterPulls(let pulls):
                        pulls == 1
                            ? nil
                            : EstimatingMeal(mealId: mealId, remaining: .afterPulls(pulls - 1))
                    case .afterEatenAtCorrected:
                        eatenAtCorrected ? nil : self
                    }
                }
            }

            mutating func put(_ change: SyncChange) {
                newestSequence += 1
                entries[change.recordKey] = Entry(sequence: newestSequence, change: change)
                if case .mealFeedback(let feedback) = change, feedback.asksSetting {
                    hasAskedMealFeedbackSetting = true
                }
            }

            var openGoal: SyncedGoal? {
                entries.values.compactMap { entry -> SyncedGoal? in
                    guard case .goal(let goal) = entry.change, goal.closure == nil else {
                        return nil
                    }
                    return goal
                }.max { $0.decidedAt < $1.decidedAt }
            }

            func current(of key: RecordKey) -> SyncWriteResult.Current {
                guard let change = entries[key]?.change else { return .absent }
                return change.isDeletion ? .deleted(change) : .value(change)
            }

            func history(of kinds: [String], before beforeSequence: Int) -> [Entry] {
                entries.filter {
                    kinds.contains($0.key.kind.rawValue) && $0.value.sequence < beforeSequence
                }
                .map(\.value).sorted { $0.sequence > $1.sequence }
            }

            mutating func pull(after afterSequence: Int, scenario: Scenario) -> [Entry] {
                if let body = scenario.mealFeedback {
                    writeMealFeedbacks(body, afterDelivered: afterSequence)
                }
                readPersonalNotes(scenario: scenario)
                answerSentTexts(scenario: scenario)
                var stillEstimating: [EstimatingMeal] = []
                for meal in estimatingMeals {
                    if let pulled = meal.pulled(
                        eatenAtCorrected: eatenAtCorrectedMealIds.contains(meal.mealId))
                    {
                        stillEstimating.append(pulled)
                        continue
                    }
                    if answerAsPhotoConversation(meal.mealId, scenario: scenario) {
                        continue
                    }
                    let retries = mealEstimationRetries[meal.mealId, default: 0]
                    if retries < scenario.failedMealEstimations {
                        let retriedTooOften = retries >= scenario.maximumMealEstimationRetries
                        put(
                            .mealEstimationStatus(
                                .init(
                                    mealId: meal.mealId,
                                    status: .failedRetryable(
                                        notBefore: retriedTooOften
                                            ? scenario.mealEstimationRetryableAt : nil))))
                        continue
                    }
                    put(.mealEstimationStatus(.init(mealId: meal.mealId, status: .estimated)))
                    for change in scenario.estimatedDishes(meal.mealId) {
                        put(change)
                    }
                }
                for dishId in estimatingDishIds {
                    if let addition = awaitedIngredientAddition(dishId: dishId) {
                        settle(
                            addition, dishId: dishId,
                            estimateIngredient: scenario.estimateIngredient)
                    } else {
                        reestimate(dishId: dishId, estimateDish: scenario.estimateDish)
                    }
                }
                if scenario.learnsUsualDishes {
                    learnUsualDishes()
                }
                let page = entries.values.filter { $0.sequence > afterSequence }
                    .sorted { $0.sequence < $1.sequence }
                let newlyEstimating = page.compactMap { entry -> EstimatingMeal? in
                    guard case .mealEstimationStatus(let status) = entry.change,
                        status.status == .estimating || status.status == .retrying,
                        !stillEstimating.contains(where: { $0.mealId == status.mealId })
                    else { return nil }
                    return EstimatingMeal(mealId: status.mealId, remaining: scenario.mealEstimation)
                }
                estimatingMeals = stillEstimating + newlyEstimating
                estimatingDishIds = page.compactMap {
                    guard case .dishEstimationStatus(let status) = $0.change,
                        status.status == .estimating
                    else { return nil }
                    return status.dishId
                }
                return page
            }

            private mutating func answerAsPhotoConversation(
                _ mealId: UUID, scenario: Scenario
            ) -> Bool {
                guard !mealIdsRecordedFromConversation.contains(mealId),
                    case .meal(let meal) = entries[.init(kind: .meal, id: mealId)]?.change,
                    !meal.photoIds.isEmpty
                else { return false }
                let caption = meal.entryMethod.sentTextId.flatMap { sentText(id: $0) }
                guard let reply = scenario.answerPhotos(caption?.body) else { return false }
                let sentTextId = caption?.id ?? UUID()
                deleteMeal(mealId)
                put(.mealEstimationStatusDeletion(mealId: mealId))
                put(
                    .sentText(
                        SyncedSentText(
                            id: sentTextId, body: caption?.body ?? "", sentAt: meal.sentAt,
                            timeZone: meal.sentTimeZone,
                            photoIds: (caption?.photoIds ?? []) + meal.photoIds)))
                put(
                    .sentTextStatus(
                        .init(
                            sentTextId: sentTextId, classification: .conversation,
                            reply: .awaiting)))
                photoReplies[sentTextId] = reply
                awaitingSentTexts[sentTextId] = 0
                return true
            }

            private mutating func recordPhotoConversationAsMeal(_ sentTextId: UUID) {
                let recordedPhotoIds = Set(
                    entries.values.flatMap { entry -> [UUID] in
                        if case .meal(let meal) = entry.change { meal.photoIds } else { [] }
                    })
                guard let sentText = sentText(id: sentTextId) else { return }
                let photoIds = sentText.photoIds.filter { !recordedPhotoIds.contains($0) }
                guard !photoIds.isEmpty else { return }
                let mealId = UUID()
                mealIdsRecordedFromConversation.insert(mealId)
                put(
                    .meal(
                        SyncedMeal(
                            id: mealId, eatenAt: sentText.sentAt,
                            eatenUtcOffsetSeconds: sentText.timeZone.secondsFromGMT(
                                for: sentText.sentAt),
                            sentAt: sentText.sentAt, sentTimeZone: sentText.timeZone,
                            entryMethod: .picked(
                                sentTextId: sentText.body.isEmpty ? nil : sentTextId),
                            photoIds: photoIds)))
                put(.mealEstimationStatus(.init(mealId: mealId, status: .estimating)))
            }

            private func sentText(id: UUID) -> SyncedSentText? {
                guard case .sentText(let sentText) = entries[.init(kind: .sentText, id: id)]?.change
                else { return nil }
                return sentText
            }

            private mutating func writeMealFeedbacks(
                _ body: String, afterDelivered afterSequence: Int
            ) {
                let delivered = mealIdsAwaitingFeedback.filter { mealId in
                    guard
                        let entry = entries[.init(kind: .mealEstimationStatus, id: mealId)],
                        case .mealEstimationStatus(let status) = entry.change
                    else { return false }
                    return status.status == .estimated && entry.sequence <= afterSequence
                }
                mealIdsAwaitingFeedback.removeAll(where: delivered.contains)
                let setting = accountSettings?.showsMealFeedback
                guard setting != false else { return }
                for mealId in delivered {
                    put(
                        .mealFeedback(
                            .init(
                                mealId: mealId, body: body,
                                asksSetting: setting == nil && !hasAskedMealFeedbackSetting)))
                }
            }

            private mutating func deleteMeal(_ mealId: UUID) {
                put(.mealDeletion(mealId: mealId))
                if case .mealFeedback = entries[.init(kind: .mealFeedback, id: mealId)]?.change {
                    put(.mealFeedbackDeletion(mealId: mealId))
                }
                if case .amountQuestion = entries[.init(kind: .amountQuestion, id: mealId)]?.change
                {
                    put(.amountQuestionDeletion(mealId: mealId))
                }
                estimatingMeals.removeAll { $0.mealId == mealId }
                mealIdsAwaitingFeedback.removeAll { $0 == mealId }
            }

            private mutating func learnUsualDishes() {
                let learned = FakeSyncServer.learnedUsualDishes(
                    from: entries.values.sorted { $0.sequence < $1.sequence }.map(\.change))
                let current = entries[learned.recordKey]?.change
                guard current != learned, current != nil || learned != .usualDishesAbsence else {
                    return
                }
                put(learned)
            }

            private mutating func answerSentTexts(scenario: Scenario) {
                for (sentTextId, remaining) in awaitingSentTexts.sorted(by: {
                    $0.key.canonicalString < $1.key.canonicalString
                }) {
                    let left = (remaining == 0 ? scenario.sentTextAnswerPulls : remaining) - 1
                    guard left == 0 else {
                        awaitingSentTexts[sentTextId] = left
                        continue
                    }
                    awaitingSentTexts[sentTextId] = nil
                    guard
                        case .sentText(let sentText) = entries[
                            .init(kind: .sentText, id: sentTextId)]?.change,
                        case .sentTextStatus(let status) = entries[
                            .init(kind: .sentTextStatus, id: sentTextId)]?.change,
                        let answer = photoReplies[sentTextId].map({ .reply($0) })
                            ?? scenario.answerSentText(sentText.body)
                    else { continue }
                    switch (status.classification, answer) {
                    case (.pending, .meal):
                        let mealId = UUID()
                        put(
                            .meal(
                                SyncedMeal(
                                    id: mealId, eatenAt: sentText.sentAt,
                                    eatenUtcOffsetSeconds: sentText.timeZone.secondsFromGMT(
                                        for: sentText.sentAt),
                                    sentAt: sentText.sentAt, sentTimeZone: sentText.timeZone,
                                    entryMethod: .written(sentTextId: sentTextId), photoIds: [])))
                        put(.mealEstimationStatus(.init(mealId: mealId, status: .estimating)))
                        mealIdsAwaitingFeedback.append(mealId)
                        put(
                            .sentTextStatus(
                                .init(
                                    sentTextId: sentTextId, classification: .meal,
                                    reply: .notRequested)))
                    case (.pending, .reply(let body)), (.conversation, .reply(let body)),
                        (.conversation, .meal(let body)):
                        reply(body, to: sentTextId)
                    case (
                        _,
                        .replyCorrectingMeals(
                            let body, let mealIds, let corrections, let changes)
                    ):
                        let replyId = UUID()
                        dishesBeforeCorrection[replyId] = dishRecords(of: corrections)
                        for change in changes {
                            put(change)
                        }
                        reply(
                            body, to: sentTextId, id: replyId, mealIds: mealIds,
                            mealCorrections: corrections)
                    case (.pending, .failsThenReply(let body)),
                        (.conversation, .failsThenReply(let body)):
                        if failedSentTextIds.contains(sentTextId) {
                            reply(body, to: sentTextId)
                        } else {
                            failedSentTextIds.insert(sentTextId)
                            put(
                                .sentTextStatus(
                                    .init(
                                        sentTextId: sentTextId, classification: .conversation,
                                        reply: .failed(.retriesExhausted))))
                        }
                    case (.meal, _):
                        continue
                    }
                }
            }

            private mutating func reply(
                _ body: String, to sentTextId: UUID, id: UUID = UUID(), mealIds: [UUID] = [],
                mealCorrections: [MealCorrection] = []
            ) {
                put(
                    .aiUtterance(
                        SyncedAiUtterance(
                            id: id, body: body, sentTextId: sentTextId, mealIds: mealIds,
                            mealCorrections: mealCorrections,
                            mealCorrectionsUndo: mealCorrections.isEmpty
                                ? .unavailable : .available)))
                put(
                    .sentTextStatus(
                        .init(
                            sentTextId: sentTextId, classification: .conversation, reply: .replied))
                )
                sentTextIdsAwaitingPersonalNoteReading.append(sentTextId)
            }

            private func dishRecords(of corrections: [MealCorrection]) -> [DishRecords] {
                Set(corrections.map(\.dishId)).compactMap { dishId in
                    guard case .dish(let dish) = entries[.init(kind: .dish, id: dishId)]?.change
                    else { return nil }
                    return DishRecords(dish: dish, ingredients: ingredients(ofDish: dishId))
                }
            }

            private mutating func restore(_ records: DishRecords) {
                deleteDish(records.dish.id)
                let dish = records.dish
                let dishId = UUID()
                put(
                    .dish(
                        SyncedDish(
                            id: dishId, mealId: dish.mealId, name: dish.name,
                            quantity: dish.quantity, positionInMeal: dish.positionInMeal,
                            version: 1)))
                for ingredient in records.ingredients {
                    put(.ingredient(ingredient.copied(id: UUID(), dishId: dishId)))
                }
            }

            private mutating func deleteDish(_ dishId: UUID) {
                put(.dishDeletion(dishId: dishId))
                for ingredient in ingredients(ofDish: dishId) {
                    put(.ingredientDeletion(ingredientId: ingredient.id))
                }
                if case .dishEstimationStatus = entries[
                    .init(kind: .dishEstimationStatus, id: dishId)]?.change
                {
                    put(.dishEstimationStatusDeletion(dishId: dishId))
                }
                estimatingDishIds.removeAll { $0 == dishId }
            }

            private mutating func readPersonalNotes(scenario: Scenario) {
                let reading = sentTextIdsAwaitingPersonalNoteReading
                sentTextIdsAwaitingPersonalNoteReading = []
                guard accountSettings?.remembersFromConversation != false else { return }
                for sentTextId in reading {
                    guard
                        case .sentText(let sentText) = entries[
                            .init(kind: .sentText, id: sentTextId)]?.change,
                        let finding = scenario.readPersonalNote(sentText.body),
                        let kind = applyFinding(finding)
                    else { continue }
                    put(
                        .personalNoteReading(
                            .init(sentTextId: sentTextId, changes: [.init(id: UUID(), kind: kind)]))
                    )
                }
            }

            private mutating func applyFinding(_ finding: PersonalNoteFinding)
                -> SyncedPersonalNoteReading.Kind?
            {
                switch finding {
                case .adds(let body):
                    return .added(personalNoteId: addPersonalNote(body))
                case .removes(let body):
                    let note = entries.values.lazy.compactMap { entry -> SyncedPersonalNote? in
                        if case .personalNote(let note) = entry.change { note } else { nil }
                    }.first { $0.body == body }
                    guard let note else { return nil }
                    put(.personalNoteDeletion(personalNoteId: note.id))
                    return .removed(personalNoteId: note.id, previousBody: body)
                case .asks(let body):
                    guard accountSettings?.remembersHealthConditions != false else { return nil }
                    return .asked(personalNoteId: UUID(), body: body)
                }
            }

            @discardableResult
            private mutating func addPersonalNote(_ body: String, id: UUID = UUID()) -> UUID {
                put(
                    .personalNote(
                        .init(
                            id: id, body: body,
                            addedAt: Date(timeIntervalSince1970: 1_792_368_000))))
                return id
            }

            private func personalNoteReading(of sentTextId: UUID) -> SyncedPersonalNoteReading? {
                guard
                    case .personalNoteReading(let reading) = entries[
                        .init(kind: .personalNoteReading, id: sentTextId)]?.change
                else { return nil }
                return reading
            }

            private mutating func settlePersonalNoteChange(
                _ changeId: UUID, inReadingOf sentTextId: UUID,
                as kind: SyncedPersonalNoteReading.Kind
            ) {
                guard let reading = personalNoteReading(of: sentTextId) else { return }
                put(
                    .personalNoteReading(
                        .init(
                            sentTextId: sentTextId,
                            changes: reading.changes.map {
                                $0.id == changeId ? .init(id: changeId, kind: kind) : $0
                            })))
            }

            private mutating func reestimate(
                dishId: UUID, estimateDish: (UUID, String) -> DishEstimate?
            ) {
                guard case .dish(let dish) = entries[.init(kind: .dish, id: dishId)]?.change else {
                    return
                }
                for ingredient in ingredients(ofDish: dishId) where !ingredient.addedByUser {
                    put(.ingredientDeletion(ingredientId: ingredient.id))
                }
                guard let estimate = estimateDish(dishId, dish.name) else {
                    put(.dishEstimationStatus(.init(dishId: dishId, status: .noDishes)))
                    return
                }
                let quantity =
                    dish.quantity?.source == .corrected ? dish.quantity : estimate.quantity
                put(.dish(dish.replacing(name: dish.name, quantity: quantity)))
                for ingredient in estimate.ingredients {
                    put(.ingredient(ingredient))
                }
                put(.dishEstimationStatus(.init(dishId: dishId, status: .estimated)))
            }

            private func awaitedIngredientAddition(dishId: UUID) -> String? {
                guard let addition = estimationStatus(dishId: dishId)?.ingredientAddition,
                    !addition.failed
                else { return nil }
                return addition.name
            }

            private mutating func settle(
                _ name: String, dishId: UUID,
                estimateIngredient: (UUID, String, String?) -> IngredientEstimate
            ) {
                let request = ingredientAdditions[dishId]
                switch estimateIngredient(dishId, name, request?.amount) {
                case .adds(let ingredient):
                    put(.ingredient(ingredient))
                    raiseVersion(dishId: dishId)
                    put(.dishEstimationStatus(.init(dishId: dishId, status: .estimated)))
                case .fails:
                    put(
                        .dishEstimationStatus(
                            .init(
                                dishId: dishId, status: request?.statusBefore ?? .estimated,
                                ingredientAddition: .init(name: name, failed: true))))
                case .keepsWaiting:
                    return
                }
                ingredientAdditions[dishId] = nil
            }

            private func estimationStatus(dishId: UUID) -> SyncedDishEstimationStatus? {
                guard
                    case .dishEstimationStatus(let status) = entries[
                        .init(kind: .dishEstimationStatus, id: dishId)]?.change
                else { return nil }
                return status
            }

            private mutating func raiseVersion(dishId: UUID) {
                guard case .dish(let dish) = entries[.init(kind: .dish, id: dishId)]?.change else {
                    return
                }
                put(.dish(dish.replacing(name: dish.name, quantity: dish.quantity)))
            }

            private mutating func enter(_ entered: NewIngredient) -> WriteOutcome {
                guard entries[.init(kind: .ingredient, id: entered.id)] == nil else {
                    return .applied
                }
                let current = ingredients(ofDish: entered.dishId)
                if let reason = rejectionReason(entering: entered, current: current) {
                    for id in entered.replacedIngredientIds {
                        put(
                            entries[.init(kind: .ingredient, id: id)]?.change
                                ?? .ingredientDeletion(ingredientId: id))
                    }
                    return .rejected(reason)
                }
                for id in entered.replacedIngredientIds {
                    put(.ingredientDeletion(ingredientId: id))
                }
                put(.ingredient(SyncedIngredient(entered)))
                raiseVersion(dishId: entered.dishId)
                if let status = estimationStatus(dishId: entered.dishId),
                    status.status != .estimated || status.ingredientAddition != nil
                {
                    put(.dishEstimationStatus(.init(dishId: entered.dishId, status: .estimated)))
                }
                return .applied
            }

            private func rejectionReason(
                entering entered: NewIngredient, current: [SyncedIngredient]
            ) -> SyncWriteResult.RejectionReason? {
                guard case .dish = entries[.init(kind: .dish, id: entered.dishId)]?.change else {
                    return .recordNotFound
                }
                if !entered.replacedIngredientIds.isEmpty,
                    Set(entered.replacedIngredientIds) != Set(current.map(\.id))
                {
                    return .ingredientsReplaced
                }
                return isEstimating(dishId: entered.dishId) ? .awaitingEstimation : nil
            }

            private mutating func deleteIngredient(_ ingredientId: UUID) -> WriteOutcome {
                guard
                    case .ingredient(let ingredient) = entries[
                        .init(kind: .ingredient, id: ingredientId)]?.change
                else {
                    put(.ingredientDeletion(ingredientId: ingredientId))
                    return .applied
                }
                if isEstimating(dishId: ingredient.dishId) {
                    return .rejected(.awaitingEstimation)
                }
                guard ingredients(ofDish: ingredient.dishId).count > 1 else {
                    return .rejected(.lastIngredient)
                }
                put(.ingredientDeletion(ingredientId: ingredientId))
                raiseVersion(dishId: ingredient.dishId)
                return .applied
            }

            private mutating func startIngredientAddition(
                dishId: UUID, name: String, amount: String?
            ) -> WriteOutcome {
                guard case .dish = entries[.init(kind: .dish, id: dishId)]?.change else {
                    return .rejected(.recordNotFound)
                }
                if isEstimating(dishId: dishId) {
                    return .rejected(.awaitingEstimation)
                }
                ingredientAdditions[dishId] = IngredientAdditionRequest(
                    amount: amount,
                    statusBefore: estimationStatus(dishId: dishId)?.status ?? .estimated)
                put(
                    .dishEstimationStatus(
                        .init(
                            dishId: dishId, status: .estimating,
                            ingredientAddition: .init(name: name, failed: false))))
                return .applied
            }

            private func reestimatesOnRename(dishId: UUID) -> Bool {
                let current = ingredients(ofDish: dishId)
                return current.isEmpty
                    || current.contains {
                        switch $0.nutrientSource {
                        case .nutritionLabel, .entered: false
                        case .foodComposition, .estimated, .shopPublished: !$0.addedByUser
                        }
                    }
            }

            private func ingredients(ofDish dishId: UUID) -> [SyncedIngredient] {
                entries.values.sorted { $0.sequence < $1.sequence }.compactMap {
                    guard case .ingredient(let ingredient) = $0.change,
                        ingredient.dishId == dishId
                    else { return nil }
                    return ingredient
                }
            }

            private func writtenMealIds(ofSentText sentTextId: UUID) -> [UUID] {
                entries.values.sorted { $0.sequence < $1.sequence }.compactMap {
                    guard case .meal(let meal) = $0.change,
                        case .written(let mealSentTextId) = meal.entryMethod,
                        mealSentTextId == sentTextId
                    else { return nil }
                    return meal.id
                }
            }

            private mutating func apply(_ correction: DishCorrection) {
                guard
                    case .dish(let dish) = entries[.init(kind: .dish, id: correction.id)]?.change
                else { return }
                let quantity: SyncedDish.Quantity? =
                    if let value = correction.quantity?.value, let current = dish.quantity,
                        value != current.value
                    {
                        .init(value: value, unit: current.unit, source: .corrected)
                    } else {
                        dish.quantity
                    }
                let renamed = correction.name != dish.name
                guard renamed || quantity != dish.quantity else { return }
                put(.dish(dish.replacing(name: correction.name, quantity: quantity)))
                for proportioned in correction.quantity?.proportionedIngredients ?? [] {
                    let key = RecordKey(kind: .ingredient, id: proportioned.ingredientId)
                    guard case .ingredient(let ingredient) = entries[key]?.change,
                        ingredient.quantity != proportioned.quantity
                    else { continue }
                    put(
                        .ingredient(
                            ingredient.replacing(
                                quantity: proportioned.quantity, source: ingredient.quantitySource)
                        ))
                }
                if renamed && reestimatesOnRename(dishId: dish.id) {
                    put(.dishEstimationStatus(.init(dishId: dish.id, status: .estimating)))
                }
            }

            mutating func apply(_ write: SyncWrite, scenario: Scenario) -> WriteOutcome {
                switch write {
                case .retryMealEstimation(_, let mealId):
                    return retryEstimation(
                        ofMeal: mealId, maximumRetries: scenario.maximumMealEstimationRetries)
                case .createUsualDishMeal(_, let meal):
                    return copy(meal)
                case .enterIngredient(_, let ingredient):
                    return enter(ingredient)
                case .deleteIngredient(_, let ingredientId):
                    return deleteIngredient(ingredientId)
                case .estimateDishIngredient(_, let dishId, let name, let amount):
                    return startIngredientAddition(dishId: dishId, name: name, amount: amount)
                // swiftlint:disable:next no_default_in_switch - 断ることのある書き込みだけを分け、残りは applyAccepted が網羅する
                default:
                    applyAccepted(write)
                    return .applied
                }
            }

            private mutating func retryEstimation(ofMeal mealId: UUID, maximumRetries: Int)
                -> WriteOutcome
            {
                guard let meal = entries[.init(kind: .meal, id: mealId)]?.change else {
                    return .rejected(.recordNotFound)
                }
                guard !meal.isDeletion,
                    case .mealEstimationStatus(let current) = entries[
                        .init(kind: .mealEstimationStatus, id: mealId)]?.change
                else { return .applied }
                let retries = mealEstimationRetries[mealId, default: 0]
                guard case .failedRetryable = current.status else {
                    put(.mealEstimationStatus(current))
                    return .applied
                }
                guard retries < maximumRetries else {
                    put(.mealEstimationStatus(current))
                    return .rejected(.retriedTooOften)
                }
                mealEstimationRetries[mealId] = retries + 1
                put(.mealEstimationStatus(.init(mealId: mealId, status: .retrying)))
                return .applied
            }

            private mutating func copy(_ meal: NewUsualDishMeal) -> WriteOutcome {
                guard entries[.init(kind: .meal, id: meal.id)] == nil else {
                    return .applied
                }
                let sources = meal.dishes.map { copy -> (SyncedDish, [SyncedIngredient])? in
                    guard
                        case .dish(let dish) = entries[
                            .init(kind: .dish, id: copy.sourceDishId)]?.change,
                        !isEstimating(dishId: dish.id)
                    else { return nil }
                    let ingredients = ingredients(ofDish: dish.id)
                    guard !ingredients.isEmpty,
                        Set(ingredients.map(\.id))
                            == Set(copy.ingredients.map(\.sourceIngredientId))
                    else { return nil }
                    return (dish, ingredients)
                }
                guard sources.allSatisfy({ $0 != nil }) else {
                    put(.mealDeletion(mealId: meal.id))
                    for copy in meal.dishes {
                        put(.dishDeletion(dishId: copy.dishId))
                        for ingredient in copy.ingredients {
                            put(.ingredientDeletion(ingredientId: ingredient.ingredientId))
                        }
                    }
                    return .rejected(.sourceChanged)
                }
                put(
                    .meal(
                        SyncedMeal(
                            id: meal.id, eatenAt: meal.eatenAt,
                            eatenUtcOffsetSeconds: meal.eatenUtcOffsetSeconds,
                            sentAt: meal.sentAt, sentTimeZone: meal.sentTimeZone,
                            entryMethod: .usualDish, photoIds: [])))
                put(.mealEstimationStatus(.init(mealId: meal.id, status: .estimated)))
                mealIdsAwaitingFeedback.append(meal.id)
                for (position, (copy, source)) in zip(meal.dishes, sources.compactMap(\.self))
                    .enumerated()
                {
                    let (dish, ingredients) = source
                    put(
                        .dish(
                            SyncedDish(
                                id: copy.dishId, mealId: meal.id, name: dish.name,
                                quantity: dish.quantity, positionInMeal: position, version: 1)))
                    let copiedIds = Dictionary(
                        uniqueKeysWithValues: copy.ingredients.map {
                            ($0.sourceIngredientId, $0.ingredientId)
                        })
                    for ingredient in ingredients {
                        guard let id = copiedIds[ingredient.id] else { continue }
                        put(.ingredient(ingredient.copied(id: id, dishId: copy.dishId)))
                    }
                }
                return .applied
            }

            private func isEstimating(dishId: UUID) -> Bool {
                estimationStatus(dishId: dishId)?.status == .estimating
            }

            private mutating func applyAccepted(_ write: SyncWrite) {
                switch write {
                case .createWeightRecord(_, let record):
                    guard entries[write.recordKey] == nil else { return }
                    put(
                        .weightRecord(
                            SyncedWeightRecord(
                                id: record.id, weightKilograms: record.weightKilograms,
                                measuredAt: record.measuredAt, timeZone: record.timeZone,
                                version: 1, imported: record.imported)))
                case .updateWeightRecord(_, let correction):
                    let current = weightRecord(write.recordKey)
                    put(
                        .weightRecord(
                            SyncedWeightRecord(
                                id: correction.id, weightKilograms: correction.weightKilograms,
                                measuredAt: correction.measuredAt, timeZone: correction.timeZone,
                                version: correction.version, imported: current?.imported)))
                case .sourceDeletedWeightRecord(_, let weightRecordId):
                    put(.weightRecordDeletion(recordId: weightRecordId))
                case .updateAccountSettings(_, let settingsId, let sendsUsageData):
                    changeAccountSettings(id: settingsId) { $0.sendsUsageData = sendsUsageData }
                case .updateMealFeedbackSetting(_, let settingsId, let showsMealFeedback):
                    changeAccountSettings(id: settingsId) {
                        $0.showsMealFeedback = showsMealFeedback
                    }
                case .updatePersonalNoteReadingSetting(
                    _, let settingsId, let remembersFromConversation):
                    changeAccountSettings(id: settingsId) {
                        $0.remembersFromConversation = remembersFromConversation
                    }
                case .updateHealthConditionNoteSetting(
                    _, let settingsId, let remembersHealthConditions):
                    changeAccountSettings(id: settingsId) {
                        $0.remembersHealthConditions = remembersHealthConditions
                    }
                case .updateMealReminderSetting(_, let settingsId, let remindsMeals):
                    changeAccountSettings(id: settingsId) { $0.remindsMeals = remindsMeals }
                case .updateWeightReminderSetting(_, let settingsId, let remindsWeight):
                    changeAccountSettings(id: settingsId) { $0.remindsWeight = remindsWeight }
                case .createUsualDishMeal, .enterIngredient, .deleteIngredient,
                    .estimateDishIngredient, .retryMealEstimation:
                    return
                case .createMeal(_, let meal, let sentText):
                    guard entries[write.recordKey] == nil else { return }
                    if let sentText {
                        put(.sentText(sentText))
                        put(
                            .sentTextStatus(
                                .init(
                                    sentTextId: sentText.id, classification: .meal,
                                    reply: .notRequested)))
                    }
                    put(.meal(meal))
                    put(.mealEstimationStatus(.init(mealId: meal.id, status: .estimating)))
                    mealIdsAwaitingFeedback.append(meal.id)
                case .updateMeal(_, _, let eatenAt):
                    guard case .meal(let meal) = entries[write.recordKey]?.change else { return }
                    put(
                        .meal(
                            SyncedMeal(
                                id: meal.id, eatenAt: eatenAt,
                                eatenUtcOffsetSeconds: meal.eatenUtcOffsetSeconds,
                                sentAt: meal.sentAt, sentTimeZone: meal.sentTimeZone,
                                entryMethod: meal.entryMethod, photoIds: meal.photoIds)))
                    eatenAtCorrectedMealIds.insert(meal.id)
                case .deleteMeal(_, let mealId):
                    deleteMeal(mealId)
                case .deleteDish(_, let dishId):
                    deleteDish(dishId)
                case .createDish(_, let newDish):
                    guard entries[write.recordKey] == nil else { return }
                    put(
                        .dish(
                            SyncedDish(
                                id: newDish.id, mealId: newDish.mealId, name: newDish.name,
                                quantity: nil, positionInMeal: newDish.positionInMeal, version: 1)))
                    put(.dishEstimationStatus(.init(dishId: newDish.id, status: .estimating)))
                case .updateDish(_, let correction):
                    apply(correction)
                case .updateIngredient(_, _, let quantity):
                    guard case .ingredient(let ingredient) = entries[write.recordKey]?.change,
                        ingredient.quantity != quantity
                    else { return }
                    put(.ingredient(ingredient.replacing(quantity: quantity, source: .corrected)))
                case .createNotice(_, let notice):
                    guard entries[write.recordKey] == nil else { return }
                    put(
                        .notice(
                            SyncedNotice(
                                id: notice.id, noticeType: notice.noticeType,
                                issuedAt: notice.issuedAt, timeZone: notice.timeZone,
                                response: nil)))
                case .createSentText(_, let sentText):
                    guard entries[write.recordKey] == nil else { return }
                    put(.sentText(sentText))
                    put(
                        .sentTextStatus(
                            .init(
                                sentTextId: sentText.id, classification: .pending,
                                reply: .notRequested)))
                    awaitingSentTexts[sentText.id] = 0
                case .resendSentTextAsConversation(_, let sentTextId):
                    guard
                        case .sentTextStatus(let status) = entries[
                            .init(kind: .sentTextStatus, id: sentTextId)]?.change,
                        status.classification == .meal
                    else { return }
                    for mealId in writtenMealIds(ofSentText: sentTextId) {
                        deleteMeal(mealId)
                    }
                    put(
                        .sentTextStatus(
                            .init(
                                sentTextId: sentTextId, classification: .conversation,
                                reply: .awaiting)))
                    awaitingSentTexts[sentTextId] = 0
                case .resendSentText(_, let sentTextId):
                    guard
                        case .sentTextStatus(let status) = entries[
                            .init(kind: .sentTextStatus, id: sentTextId)]?.change
                    else { return }
                    switch status.reply {
                    case .halted, .failed:
                        put(
                            .sentTextStatus(
                                .init(
                                    sentTextId: sentTextId,
                                    classification: status.classification, reply: .awaiting)))
                        awaitingSentTexts[sentTextId] = 0
                    case .notRequested, .awaiting, .replied:
                        return
                    }
                case .recordPhotoConversationAsMeal(_, let sentTextId):
                    recordPhotoConversationAsMeal(sentTextId)
                case .createPersonalNote(_, let personalNoteId, let body):
                    guard entries[write.recordKey] == nil else { return }
                    addPersonalNote(body, id: personalNoteId)
                case .updatePersonalNote(_, _, let body):
                    guard case .personalNote(let note) = entries[write.recordKey]?.change else {
                        return
                    }
                    put(.personalNote(.init(id: note.id, body: body, addedAt: note.addedAt)))
                case .deletePersonalNote(_, let personalNoteId):
                    put(.personalNoteDeletion(personalNoteId: personalNoteId))
                case .answerPersonalNoteQuestion(_, let sentTextId, let changeId, let remembers):
                    guard
                        case .asked(let noteId, let body) = personalNoteReading(of: sentTextId)?
                            .changes.first(where: { $0.id == changeId })?.kind
                    else { return }
                    if remembers {
                        addPersonalNote(body, id: noteId)
                    } else {
                        changeAccountSettings(id: UUID()) {
                            $0.remembersHealthConditions = false
                        }
                    }
                    settlePersonalNoteChange(
                        changeId, inReadingOf: sentTextId,
                        as: remembers ? .added(personalNoteId: noteId) : .declined)
                case .undoPersonalNoteChange(_, let sentTextId, let changeId):
                    guard
                        case .removed(_, let previousBody?) = personalNoteReading(of: sentTextId)?
                            .changes.first(where: { $0.id == changeId })?.kind
                    else { return }
                    addPersonalNote(previousBody)
                    settlePersonalNoteChange(changeId, inReadingOf: sentTextId, as: .undone)
                case .undoMealCorrections(_, let aiUtteranceId):
                    guard
                        case .aiUtterance(let reply) = entries[
                            .init(kind: .aiUtterance, id: aiUtteranceId)]?.change
                    else { return }
                    for records in dishesBeforeCorrection.removeValue(forKey: aiUtteranceId) ?? [] {
                        restore(records)
                    }
                    put(
                        .aiUtterance(
                            SyncedAiUtterance(
                                id: reply.id, body: reply.body, sentTextId: reply.sentTextId,
                                mealIds: reply.mealIds, mealCorrections: reply.mealCorrections,
                                mealCorrectionsUndo: .undone)))
                case .answerAmountQuestion(_, let mealId, let grams):
                    guard
                        case .amountQuestion(let question) = entries[write.recordKey]?.change,
                        question.answer?.grams != grams
                    else { return }
                    let repeatsAnswer = entries.values.contains {
                        if case .amountQuestion(let other) = $0.change {
                            other.mealId != mealId && other.answer?.grams == grams
                        } else {
                            false
                        }
                    }
                    let noteId =
                        repeatsAnswer
                        ? addPersonalNote("\(question.subject)は \(Int(grams)) g") : nil
                    put(
                        .amountQuestion(
                            SyncedAmountQuestion(
                                mealId: mealId, ingredientId: question.ingredientId,
                                subject: question.subject,
                                estimatedGrams: question.estimatedGrams,
                                choices: question.choices,
                                answer: .init(grams: grams, rememberedNoteId: noteId))))
                case .answerMissingMealQuestion(_, let questionId, let answer):
                    guard
                        case .missingMealQuestion(let question) = entries[write.recordKey]?.change
                    else { return }
                    put(
                        .missingMealQuestion(
                            SyncedMissingMealQuestion(
                                id: questionId, slot: question.slot, askedOn: question.askedOn,
                                missingDayCount: question.missingDayCount, answer: answer)))
                case .respondNotice(_, _, let response):
                    guard case .notice(let notice) = entries[write.recordKey]?.change else {
                        return
                    }
                    put(
                        .notice(
                            SyncedNotice(
                                id: notice.id, noticeType: notice.noticeType,
                                issuedAt: notice.issuedAt, timeZone: notice.timeZone,
                                response: response)))
                }
            }

            private mutating func changeAccountSettings(
                id: UUID, _ change: (inout SyncedAccountSettings) -> Void
            ) {
                var settings =
                    accountSettings
                    ?? SyncedAccountSettings(
                        id: id, sendsUsageData: true, showsMealFeedback: nil,
                        remembersFromConversation: nil, remembersHealthConditions: nil,
                        remindsMeals: nil, remindsWeight: nil)
                change(&settings)
                put(.accountSettings(settings))
            }

            private var accountSettings: SyncedAccountSettings? {
                entries.values.lazy.compactMap {
                    if case .accountSettings(let settings) = $0.change { settings } else { nil }
                }.first
            }

            private func weightRecord(_ key: RecordKey) -> SyncedWeightRecord? {
                guard case .weightRecord(let record) = entries[key]?.change else { return nil }
                return record
            }
        }
    }

    extension FakeSyncServer {
        enum WriteOutcome {
            case applied
            case rejected(SyncWriteResult.RejectionReason)
        }
    }

    extension SyncedDish {
        fileprivate func replacing(name: String, quantity: Quantity?) -> SyncedDish {
            SyncedDish(
                id: id, mealId: mealId, name: name, quantity: quantity,
                positionInMeal: positionInMeal, version: version + 1)
        }
    }

    extension SyncedIngredient {
        fileprivate func copied(id: UUID, dishId: UUID) -> SyncedIngredient {
            SyncedIngredient(
                id: id, dishId: dishId, name: name, quantity: quantity,
                quantitySource: quantitySource, unit: unit, edibleGramsPerUnit: edibleGramsPerUnit,
                positionInDish: positionInDish, nutrientSource: nutrientSource,
                nutrients: nutrients)
        }

        fileprivate func replacing(quantity: Double, source: SyncedQuantitySource)
            -> SyncedIngredient
        {
            SyncedIngredient(
                id: id, dishId: dishId, name: name, quantity: quantity, quantitySource: source,
                unit: unit, edibleGramsPerUnit: edibleGramsPerUnit, positionInDish: positionInDish,
                nutrientSource: nutrientSource, nutrients: nutrients, addedByUser: addedByUser)
        }

        fileprivate init(_ entered: NewIngredient) {
            self.init(
                id: entered.id, dishId: entered.dishId, name: entered.name,
                quantity: entered.quantity, quantitySource: .corrected, unit: entered.unit,
                edibleGramsPerUnit: 1, positionInDish: entered.positionInDish,
                nutrientSource: .entered(basisGrams: entered.quantity),
                nutrients: entered.nutrients, addedByUser: true)
        }
    }
#endif
