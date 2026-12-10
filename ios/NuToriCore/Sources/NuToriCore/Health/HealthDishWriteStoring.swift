public import Foundation

public protocol HealthDishWriteStoring: Sendable {
    func dishVersionsWrittenToHealth() async throws -> [UUID: Int]

    func markDishWrittenToHealth(dishId: UUID, version: Int) async throws

    func unmarkDishWrittenToHealth(dishId: UUID) async throws
}
