public import NuToriAPI

extension SyncChange {
    public var kindName: RecordKindName? {
        serverKindName.flatMap { RecordKindName.byServerName[$0] }
    }
}

extension RecordKindName {
    fileprivate static let byServerName = Dictionary(
        uniqueKeysWithValues: allCases.map { ($0.serverName, $0) })
}
