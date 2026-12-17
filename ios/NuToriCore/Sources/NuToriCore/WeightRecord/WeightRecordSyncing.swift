public import Foundation
public import NuToriAPI

public struct WeightRecordSyncing: CacheApplying, RecordKindWrites {
    public static let kindName = RecordKindName.weightRecord

    public var name: RecordKindName { Self.kindName }

    public var writes: (any RecordKindWrites)? { self }

    public struct Current: Sendable, Equatable {
        public let records: [WeightRecord]
        public let removedRecordIds: [UUID]
    }

    public init() {}

    public func syncWrite(for entry: PendingEntry) throws -> SyncWrite {
        let pending = try PendingWeightRecordWrite(entry: entry)
        switch pending.write {
        case .createWeightRecord(let record):
            return .createWeightRecord(writeId: pending.writeId, record: NewWeightRecord(record))
        case .correctWeightRecord(let record):
            return .updateWeightRecord(
                writeId: pending.writeId, correction: WeightRecordCorrection(record))
        case .sourceDeletedWeightRecord(let recordId):
            return .sourceDeletedWeightRecord(writeId: pending.writeId, weightRecordId: recordId)
        }
    }

    public func undeliveredRecords(of entry: PendingEntry) -> [UndeliveredRecords.Record] {
        guard let pending = try? PendingWeightRecordWrite(entry: entry) else { return [] }
        switch pending.write {
        case .createWeightRecord(let record), .correctWeightRecord(let record):
            return [UndeliveredRecords.Record(kind: name, id: record.id)]
        case .sourceDeletedWeightRecord:
            return []
        }
    }

    public func rejection(
        of entry: PendingEntry,
        reason: SyncWriteResult.RejectionReason,
        current: SyncWriteResult.Current?,
        shown: ShownRecords
    ) throws -> KindRejection {
        let pending = try PendingWeightRecordWrite(entry: entry)
        let serverHasValue: Bool
        if case .value = current { serverHasValue = true } else { serverHasValue = false }
        switch pending.write {
        case .createWeightRecord(let record), .correctWeightRecord(let record):
            return KindRejection(
                rejectedWrite: RejectedWrite(
                    writeId: pending.writeId, reason: reason,
                    record: .weightRecord(record, serverHasValue: serverHasValue)),
                removingChanges: current == .absent
                    ? [.weightRecordDeletion(recordId: record.id)] : []
            )
        case .sourceDeletedWeightRecord:
            return KindRejection.none
        }
    }

    public func saving(_ record: WeightRecord, enqueuing write: PendingWeightRecordWrite) throws
        -> SyncBoxResult
    {
        SyncBoxResult(
            enqueuing: [try write.entry()],
            changes: [.weightRecord(SyncedWeightRecord(record))]
        )
    }

    public func importing(
        _ records: [WeightRecord],
        sourceDeletedRecordIds: [UUID],
        now: () -> Date,
        anchor: HealthAnchor
    ) throws -> SyncBoxResult {
        let writes: [WeightRecordWrite] =
            records.map { .createWeightRecord($0) }
            + sourceDeletedRecordIds.map { .sourceDeletedWeightRecord(recordId: $0) }
        return SyncBoxResult(
            enqueuing: try writes.map {
                try PendingWeightRecordWrite(enqueuedAt: now(), write: $0).entry()
            },
            changes: records.map { .weightRecord(SyncedWeightRecord($0)) },
            healthSyncStateUpdate: .anchor(anchor)
        )
    }

    public func apply(_ changes: [SyncChange], to cache: any KeyedRecordCache<WeightRecord, UUID>)
        throws
    {
        let current = current(from: changes)
        for record in current.records {
            try cache.upsert(record)
        }
        for recordId in current.removedRecordIds {
            try cache.remove(id: recordId)
        }
    }

    public func erase(_ cache: any KeyedRecordCache<WeightRecord, UUID>) throws {
        try cache.removeAll()
    }

    public func current(from changes: [SyncChange]) -> Current {
        var records: [WeightRecord] = []
        var removedRecordIds: [UUID] = []
        for change in changes {
            if case .weightRecord(let record) = change {
                records.append(WeightRecord(record))
            } else if case .weightRecordDeletion(let recordId) = change {
                removedRecordIds.append(recordId)
            }
        }
        return Current(records: records, removedRecordIds: removedRecordIds)
    }
}

extension NewWeightRecord {
    init(_ record: WeightRecord) {
        self.init(
            id: record.id,
            weightKilograms: record.kilograms,
            measuredAt: record.instant,
            timeZone: record.timeZone,
            imported: record.inputSource.importedSource.map { source in
                SyncedWeightRecord.Imported(
                    sourceAppName: source.appName,
                    sourceBundleId: source.bundleId,
                    healthKitSampleId: source.healthKitSampleId,
                    bodyFat: source.bodyFat.map {
                        SyncedWeightRecord.Imported.BodyFat(
                            percentage: $0.percentage,
                            healthKitSampleId: $0.healthKitSampleId
                        )
                    }
                )
            }
        )
    }
}

extension SyncedWeightRecord {
    init(_ record: WeightRecord) {
        let new = NewWeightRecord(record)
        self.init(
            id: record.id,
            weightKilograms: record.kilograms,
            measuredAt: record.instant,
            timeZone: record.timeZone,
            version: record.version,
            imported: new.imported
        )
    }
}

extension WeightRecordCorrection {
    init(_ record: WeightRecord) {
        self.init(
            id: record.id,
            weightKilograms: record.kilograms,
            measuredAt: record.instant,
            timeZone: record.timeZone,
            version: record.version
        )
    }
}

extension WeightRecord {
    init(_ record: SyncedWeightRecord) {
        self.init(
            id: record.id,
            kilograms: record.weightKilograms,
            instant: record.measuredAt,
            timeZone: record.timeZone,
            inputSource: record.imported.map { imported in
                .imported(
                    ImportedSource(
                        appName: imported.sourceAppName,
                        bundleId: imported.sourceBundleId,
                        healthKitSampleId: imported.healthKitSampleId,
                        bodyFat: imported.bodyFat.map {
                            ImportedSource.BodyFat(
                                percentage: $0.percentage,
                                healthKitSampleId: $0.healthKitSampleId
                            )
                        }
                    )
                )
            } ?? .manual,
            version: record.version
        )
    }
}

extension WeightRecord.InputSource {
    var importedSource: WeightRecord.ImportedSource? {
        switch self {
        case .manual: nil
        case .imported(let source): source
        }
    }
}
