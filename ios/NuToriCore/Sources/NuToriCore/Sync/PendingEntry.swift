public import Foundation

public struct PendingEntry: Sendable, Equatable {
    public let writeId: UUID
    public let enqueuedAt: Date
    public let kind: RecordKindName
    public let content: Data

    public init(writeId: UUID, enqueuedAt: Date, kind: RecordKindName, content: Data) {
        self.writeId = writeId
        self.enqueuedAt = enqueuedAt
        self.kind = kind
        self.content = content
    }

    public struct InvalidContentError: Error, Equatable {
        public let kind: RecordKindName

        public init(kind: RecordKindName) {
            self.kind = kind
        }
    }
}
