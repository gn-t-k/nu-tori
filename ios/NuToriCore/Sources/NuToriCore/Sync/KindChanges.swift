public import NuToriAPI

public struct KindChanges: Sendable, Equatable {
    public let kind: RecordKindName
    public let changes: [SyncChange]

    private init(kind: RecordKindName, changes: [SyncChange]) {
        self.kind = kind
        self.changes = changes
    }

    func batches(ofAtMost size: Int) -> [KindChanges] {
        stride(from: 0, to: changes.count, by: size).map { start in
            KindChanges(
                kind: kind, changes: Array(changes[start..<min(start + size, changes.count)]))
        }
    }

    public static func grouping(_ changes: [SyncChange]) -> [KindChanges] {
        var groups: [KindChanges] = []
        var run: (kind: RecordKindName, changes: [SyncChange])?
        for change in changes {
            guard let kind = change.kindName else { continue }
            if run?.kind == kind {
                run?.changes.append(change)
                continue
            }
            if let run {
                groups.append(KindChanges(kind: run.kind, changes: run.changes))
            }
            run = (kind, [change])
        }
        if let run {
            groups.append(KindChanges(kind: run.kind, changes: run.changes))
        }
        return groups
    }

    public static func owned(by name: RecordKindName, in changes: [SyncChange]) -> KindChanges {
        KindChanges(kind: name, changes: changes.filter { $0.kindName == name })
    }
}
