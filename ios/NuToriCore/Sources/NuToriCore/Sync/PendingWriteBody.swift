import Foundation

public protocol PendingWriteBody: Sendable, Equatable {
    associatedtype Stored: Codable

    static var kindName: RecordKindName { get }

    var stored: Stored { get }

    init?(stored: Stored)
}

extension PendingWriteBody {
    func content() throws -> Data {
        try JSONEncoder().encode(stored)
    }

    init(content: Data) throws {
        guard let stored = try? JSONDecoder().decode(Stored.self, from: content),
            let write = Self(stored: stored)
        else {
            throw PendingEntry.InvalidContentError(kind: Self.kindName)
        }
        self = write
    }
}
