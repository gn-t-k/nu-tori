import Foundation
import NuToriCore

final class HealthStoreMock: HealthStore, @unchecked Sendable {
    private(set) var authorizationRequests = 0
    private(set) var readRequests: [ReadRequest] = []
    private(set) var writes: [HealthWeightWrite] = []
    private(set) var nutritionAuthorizationRequests = 0
    private(set) var nutritionWrites: [HealthNutritionWrite] = []
    private(set) var nutritionDeletions: [UUID] = []
    private(set) var goalSetupAuthorizationRequests = 0
    private(set) var dietaryEnergyReadRequests: [DailyReadRequest] = []
    private(set) var stepCountReadRequests: [DailyReadRequest] = []

    struct DailyReadRequest: Equatable {
        let days: ClosedRange<CalendarDay>
        let timeZone: TimeZone
    }

    struct GoalSetup {
        var requestStatus = HealthAuthorizationRequestStatus.alreadyRequested
        /// 許可を求めたあと、求め終えた状態になるか。偽なら、求めても状態が変わらない（求めるのに失敗した、など）
        var completesRequest = false
        var dietaryEnergy: [HealthDailySourceEnergy] = []
        var dietaryEnergyBoundary: Date?
        var dailySteps: [CalendarDay: Int] = [:]
        var stepCountBoundary: Date?
        var heightCentimeters: Double?
        var dateOfBirth: CalendarDay?
        var sex: BiologicalSex?
    }

    struct ReadRequest: Equatable {
        let anchor: HealthAnchor?
        let notBefore: Date?
    }

    static func ok(
        requestStatus: HealthAuthorizationRequestStatus = .alreadyRequested,
        isWriteAuthorized: Bool = true,
        earliestAuthorizedSampleDate: Date? = nil,
        changes: HealthChanges = .fixture(),
        nutritionRequestStatus: HealthAuthorizationRequestStatus = .alreadyRequested,
        authorizedNutrients: Set<HealthNutrient> = Set(HealthNutrient.allCases),
        nutritionFailure: (any Error)? = nil,
        goalSetup: GoalSetup = GoalSetup(),
        completesRequest: Bool = false
    ) -> HealthStoreMock {
        HealthStoreMock(
            requestStatus: requestStatus,
            completesRequest: completesRequest,
            isWriteAuthorized: isWriteAuthorized,
            earliestAuthorizedSampleDate: earliestAuthorizedSampleDate,
            changes: changes,
            nutritionRequestStatus: nutritionRequestStatus,
            authorizedNutrients: authorizedNutrients,
            nutritionFailure: nutritionFailure,
            goalSetup: goalSetup,
            failure: nil,
            responds: true
        )
    }

    static func unresponsive() -> HealthStoreMock {
        HealthStoreMock(
            requestStatus: .alreadyRequested,
            completesRequest: false,
            isWriteAuthorized: true,
            earliestAuthorizedSampleDate: nil,
            changes: .fixture(),
            nutritionRequestStatus: .alreadyRequested,
            authorizedNutrients: Set(HealthNutrient.allCases),
            nutritionFailure: nil,
            goalSetup: GoalSetup(),
            failure: nil,
            responds: false
        )
    }

    static func error(_ error: any Error) -> HealthStoreMock {
        HealthStoreMock(
            requestStatus: .alreadyRequested,
            completesRequest: false,
            isWriteAuthorized: true,
            earliestAuthorizedSampleDate: nil,
            changes: .fixture(),
            nutritionRequestStatus: .alreadyRequested,
            authorizedNutrients: Set(HealthNutrient.allCases),
            nutritionFailure: nil,
            goalSetup: GoalSetup(),
            failure: error,
            responds: true
        )
    }

    func authorizationRequestStatus() async throws -> HealthAuthorizationRequestStatus {
        try await respond()
        return requestStatus
    }

    func requestAuthorization() async throws {
        try await respond()
        authorizationRequests += 1
        if completesRequest { requestStatus = .alreadyRequested }
    }

    func isWeightWriteAuthorized() async throws -> Bool {
        try await respond()
        return isWriteAuthorized
    }

    func earliestAuthorizedSampleDate() async throws -> Date? {
        try await respond()
        return earliestAuthorizedSampleDateValue
    }

    func beforeWritingNutrition(_ work: @escaping @Sendable () async -> Void) {
        beforeNutritionWrite = work
    }

    func beforeAnsweringWeightChanges(_ work: @escaping @Sendable () async -> Void) {
        beforeWeightChanges = work
    }

    func readWeightChanges(after anchor: HealthAnchor?, notBefore: Date?) async throws
        -> HealthChanges
    {
        try await respond()
        readRequests.append(ReadRequest(anchor: anchor, notBefore: notBefore))
        await beforeWeightChanges()
        return changes
    }

    func writeWeight(_ write: HealthWeightWrite) async throws {
        try await respond()
        writes.append(write)
    }

    func nutritionAuthorizationRequestStatus() async throws -> HealthAuthorizationRequestStatus {
        try await respond()
        return nutritionRequestStatus
    }

    func requestNutritionAuthorization() async throws {
        try await respond()
        nutritionAuthorizationRequests += 1
    }

    func writeAuthorizedNutrients() async throws -> Set<HealthNutrient> {
        try await respond()
        return authorizedNutrients
    }

    func writeNutrition(_ write: HealthNutritionWrite) async throws {
        try await respond()
        if let nutritionFailure { throw nutritionFailure }
        await beforeNutritionWrite()
        nutritionWrites.append(write)
    }

    func deleteNutrition(syncId: UUID) async throws {
        try await respond()
        if let nutritionFailure { throw nutritionFailure }
        nutritionDeletions.append(syncId)
    }

    func goalSetupAuthorizationRequestStatus() async throws -> HealthAuthorizationRequestStatus {
        try await respond()
        return goalSetup.requestStatus
    }

    func requestGoalSetupAuthorization() async throws {
        try await respond()
        goalSetupAuthorizationRequests += 1
        if goalSetup.completesRequest { goalSetup.requestStatus = .alreadyRequested }
    }

    func earliestAuthorizedSampleDate(for quantity: HealthDailyQuantity) async throws -> Date? {
        try await respond()
        switch quantity {
        case .dietaryEnergy: return goalSetup.dietaryEnergyBoundary
        case .stepCount: return goalSetup.stepCountBoundary
        }
    }

    func readDailyDietaryEnergyBySource(days: ClosedRange<CalendarDay>, in timeZone: TimeZone)
        async throws -> [HealthDailySourceEnergy]
    {
        try await respond()
        dietaryEnergyReadRequests.append(DailyReadRequest(days: days, timeZone: timeZone))
        return goalSetup.dietaryEnergy
    }

    func readDailyStepCounts(days: ClosedRange<CalendarDay>, in timeZone: TimeZone)
        async throws -> [CalendarDay: Int]
    {
        try await respond()
        stepCountReadRequests.append(DailyReadRequest(days: days, timeZone: timeZone))
        return goalSetup.dailySteps
    }

    func readLatestHeightCentimeters() async throws -> Double? {
        try await respond()
        return goalSetup.heightCentimeters
    }

    func readDateOfBirth() async throws -> CalendarDay? {
        try await respond()
        return goalSetup.dateOfBirth
    }

    func readBiologicalSex() async throws -> BiologicalSex? {
        try await respond()
        return goalSetup.sex
    }

    private var requestStatus: HealthAuthorizationRequestStatus
    private let completesRequest: Bool
    private let isWriteAuthorized: Bool
    private var beforeNutritionWrite: @Sendable () async -> Void = {}
    private var beforeWeightChanges: @Sendable () async -> Void = {}
    private let earliestAuthorizedSampleDateValue: Date?
    private let changes: HealthChanges
    private let nutritionRequestStatus: HealthAuthorizationRequestStatus
    private let authorizedNutrients: Set<HealthNutrient>
    private let nutritionFailure: (any Error)?
    private var goalSetup: GoalSetup
    private let failure: (any Error)?
    private let responds: Bool

    private init(
        requestStatus: HealthAuthorizationRequestStatus,
        completesRequest: Bool,
        isWriteAuthorized: Bool,
        earliestAuthorizedSampleDate: Date?,
        changes: HealthChanges,
        nutritionRequestStatus: HealthAuthorizationRequestStatus,
        authorizedNutrients: Set<HealthNutrient>,
        nutritionFailure: (any Error)?,
        goalSetup: GoalSetup,
        failure: (any Error)?,
        responds: Bool
    ) {
        self.requestStatus = requestStatus
        self.completesRequest = completesRequest
        self.isWriteAuthorized = isWriteAuthorized
        earliestAuthorizedSampleDateValue = earliestAuthorizedSampleDate
        self.changes = changes
        self.nutritionRequestStatus = nutritionRequestStatus
        self.authorizedNutrients = authorizedNutrients
        self.nutritionFailure = nutritionFailure
        self.goalSetup = goalSetup
        self.failure = failure
        self.responds = responds
    }

    private func respond() async throws {
        if !responds { try await Task.sleep(for: .seconds(60 * 60 * 24)) }
        if let failure { throw failure }
    }
}
