public import Foundation

public struct Pending<Write: PendingWriteBody>: Sendable, Equatable {
    public let writeId: UUID
    public let enqueuedAt: Date
    public let write: Write

    public init(writeId: UUID = UUID(), enqueuedAt: Date, write: Write) {
        self.writeId = writeId
        self.enqueuedAt = enqueuedAt
        self.write = write
    }

    public init(entry: PendingEntry) throws {
        guard entry.kind == Write.kindName else {
            throw PendingEntry.InvalidContentError(kind: entry.kind)
        }
        self.init(
            writeId: entry.writeId,
            enqueuedAt: entry.enqueuedAt,
            write: try Write(content: entry.content)
        )
    }

    public func entry() throws -> PendingEntry {
        PendingEntry(
            writeId: writeId,
            enqueuedAt: enqueuedAt,
            kind: Write.kindName,
            content: try write.content()
        )
    }
}
