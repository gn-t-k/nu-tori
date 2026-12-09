public import NuToriCore

extension RecordKindRegistry where Cache == RecordCacheMock {
    public static func ok(extra: [any RecordKind<RecordCacheMock>] = [])
        -> RecordKindRegistry<RecordCacheMock>
    {
        let base = RecordKindRegistry(ports: RecordCacheMock.Ports()).kinds
        let replaced = Set(extra.map(\.name))
        let kept = base.filter { !replaced.contains($0.name) }
        return RecordKindRegistry((kept + extra).sorted { $0.name < $1.name })
    }
}
