public import Foundation

public protocol HealthStore: Sendable {
    func authorizationRequestStatus() async throws -> HealthAuthorizationRequestStatus

    func requestAuthorization() async throws

    func isWeightWriteAuthorized() async throws -> Bool

    /// 読み取りの期間の境界。iOS 27 だけが持ち、それより前の版では nil
    func earliestAuthorizedSampleDate() async throws -> Date?

    func readWeightChanges(after anchor: HealthAnchor?, notBefore: Date?) async throws
        -> HealthChanges

    func writeWeight(_ write: HealthWeightWrite) async throws

    func nutritionAuthorizationRequestStatus() async throws -> HealthAuthorizationRequestStatus

    func requestNutritionAuthorization() async throws

    func writeAuthorizedNutrients() async throws -> Set<HealthNutrient>

    func writeNutrition(_ write: HealthNutritionWrite) async throws

    func deleteNutrition(syncId: UUID) async throws

    func goalSetupAuthorizationRequestStatus() async throws -> HealthAuthorizationRequestStatus

    func requestGoalSetupAuthorization() async throws

    /// 読み取りの期間の境界。iOS 27 だけが持ち、それより前の版では nil
    func earliestAuthorizedSampleDate(for quantity: HealthDailyQuantity) async throws -> Date?

    func readDailyDietaryEnergyBySource(days: ClosedRange<CalendarDay>, in timeZone: TimeZone)
        async throws -> [HealthDailySourceEnergy]

    /// 出どころの重なりはヘルスケアがならす
    func readDailyStepCounts(days: ClosedRange<CalendarDay>, in timeZone: TimeZone)
        async throws -> [CalendarDay: Int]

    func readLatestHeightCentimeters() async throws -> Double?

    func readDateOfBirth() async throws -> CalendarDay?

    func readBiologicalSex() async throws -> BiologicalSex?
}
