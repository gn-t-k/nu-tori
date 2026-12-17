import Foundation
import NuToriCore
import SwiftData

@Model
nonisolated final class CachedAiUtterance {
    @Attribute(.unique) var utteranceId: UUID
    var body: String
    var sentTextId: UUID
    var mealIds: [UUID]

    init(_ utterance: AiUtterance) {
        utteranceId = utterance.id
        body = ""
        sentTextId = UUID()
        mealIds = []
        apply(utterance)
    }

    func apply(_ utterance: AiUtterance) {
        body = utterance.body
        sentTextId = utterance.sentTextId
        mealIds = utterance.mealIds
    }

    func aiUtterance() -> AiUtterance {
        AiUtterance(id: utteranceId, body: body, sentTextId: sentTextId, mealIds: mealIds)
    }
}
