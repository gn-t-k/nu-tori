#if DEBUG
    import Foundation
    import NuToriCore

    nonisolated struct UnresponsiveHealthStore: HealthStore {
        func authorizationRequestStatus() async throws -> HealthAuthorizationRequestStatus {
            try await neverAnswer()
        }

        func requestAuthorization() async throws { try await neverAnswer() as Void }

        func isWeightWriteAuthorized() async throws -> Bool { try await neverAnswer() }

        func earliestAuthorizedSampleDate() async throws -> Date? { try await neverAnswer() }

        func readWeightChanges(after anchor: HealthAnchor?, notBefore: Date?) async throws
            -> HealthChanges
        {
            try await neverAnswer()
        }

        func writeWeight(_ write: HealthWeightWrite) async throws {
            try await neverAnswer() as Void
        }

        func nutritionAuthorizationRequestStatus() async throws -> HealthAuthorizationRequestStatus
        {
            try await neverAnswer()
        }

        func requestNutritionAuthorization() async throws { try await neverAnswer() as Void }

        func writeAuthorizedNutrients() async throws -> Set<HealthNutrient> {
            try await neverAnswer()
        }

        func writeNutrition(_ write: HealthNutritionWrite) async throws {
            try await neverAnswer() as Void
        }

        func deleteNutrition(syncId: UUID) async throws { try await neverAnswer() as Void }

        func goalSetupAuthorizationRequestStatus() async throws -> HealthAuthorizationRequestStatus
        {
            try await neverAnswer()
        }

        func requestGoalSetupAuthorization() async throws { try await neverAnswer() as Void }

        func earliestAuthorizedSampleDate(for quantity: HealthDailyQuantity) async throws -> Date? {
            try await neverAnswer()
        }

        func readDailyDietaryEnergyBySource(days: ClosedRange<CalendarDay>, in timeZone: TimeZone)
            async throws -> [HealthDailySourceEnergy]
        {
            try await neverAnswer()
        }

        func readDailyStepCounts(days: ClosedRange<CalendarDay>, in timeZone: TimeZone)
            async throws -> [CalendarDay: Int]
        {
            try await neverAnswer()
        }

        func readLatestHeightCentimeters() async throws -> Double? { try await neverAnswer() }

        func readDateOfBirth() async throws -> CalendarDay? { try await neverAnswer() }

        func readBiologicalSex() async throws -> BiologicalSex? { try await neverAnswer() }

        private func neverAnswer<T>() async throws -> T {
            try await Task.sleep(for: .seconds(60 * 60 * 24))
            throw CancellationError()
        }
    }
#endif
