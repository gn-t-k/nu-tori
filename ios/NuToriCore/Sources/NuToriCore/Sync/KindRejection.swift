public import NuToriAPI

public struct KindRejection: Sendable, Equatable {
    public let rejectedWrite: RejectedWrite?
    public let removingChanges: [SyncChange]

    public static let none = KindRejection(rejectedWrite: nil, removingChanges: [])

    public init(rejectedWrite: RejectedWrite?, removingChanges: [SyncChange]) {
        self.rejectedWrite = rejectedWrite
        self.removingChanges = removingChanges
    }
}
