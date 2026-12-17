public import Foundation

public struct RejectedLines: Sendable, Equatable {
    public private(set) var lines: [RejectedLine] = []

    public init() {}

    public mutating func add(_ writes: [RejectedWrite]) {
        for write in writes {
            let line = RejectedLine(write.record)
            remove(recordId: line.recordId)
            lines.append(line)
        }
    }

    public mutating func remove(recordId: UUID) {
        lines.removeAll { $0.recordId == recordId }
    }

    public mutating func removeAll() {
        lines.removeAll()
    }
}
