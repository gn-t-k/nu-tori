public import Foundation
public import NuToriAPI

public struct AiUtterance: Hashable, Sendable {
    public let id: UUID
    public let body: String
    public let sentTextId: UUID
    public let mealIds: [UUID]
    public let mealCorrections: [MealCorrection]
    public let mealCorrectionsUndone: Bool

    public init(
        id: UUID, body: String, sentTextId: UUID, mealIds: [UUID],
        mealCorrections: [MealCorrection] = [], mealCorrectionsUndone: Bool = false
    ) {
        self.id = id
        self.body = body
        self.sentTextId = sentTextId
        self.mealIds = mealIds
        self.mealCorrections = mealCorrections
        self.mealCorrectionsUndone = mealCorrectionsUndone
    }
}
