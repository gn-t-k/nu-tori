public import Foundation

public protocol ParentKeyedStatus {
    associatedtype Value

    var parentId: UUID { get }
    var status: Value { get }
}

extension Sequence where Element: ParentKeyedStatus {
    public func statusesByParentId() -> [UUID: Element.Value] {
        Dictionary(map { ($0.parentId, $0.status) }, uniquingKeysWith: { _, last in last })
    }
}
