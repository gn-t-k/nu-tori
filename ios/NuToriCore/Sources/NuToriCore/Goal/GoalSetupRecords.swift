public import Foundation
public import NuToriAPI

public protocol GoalSetupRecords: Sendable {
    func goalSetupStart(today: CalendarDay) async throws -> GoalSetupStart

    func sendWeightRecordsForGoalSetup() async -> Bool

    func recordWeight(kilograms: Double, at instant: Date, in timeZone: TimeZone) async throws

    func applyGoalDecision(_ changes: [SyncChange]) async throws

    func respondToGoalSetupNotice() async
}
