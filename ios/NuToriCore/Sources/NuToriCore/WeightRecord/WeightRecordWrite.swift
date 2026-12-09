public import Foundation

public enum WeightRecordWrite: PendingWriteBody {
    case createWeightRecord(WeightRecord)
    case correctWeightRecord(WeightRecord)
    case sourceDeletedWeightRecord(recordId: UUID)

    public static var kindName: RecordKindName { WeightRecordSyncing.kindName }

    public var stored: Stored {
        switch self {
        case .createWeightRecord(let record):
            .create(StoredRecord(record))
        case .correctWeightRecord(let record):
            .correct(record: StoredRecord(record))
        case .sourceDeletedWeightRecord(let recordId):
            .sourceDeleted(recordId: recordId)
        }
    }

    public init?(stored: Stored) {
        switch stored {
        case .create(let record):
            guard let record = record.weightRecord() else { return nil }
            self = .createWeightRecord(record)
        case .correct(let record):
            guard let record = record.weightRecord() else { return nil }
            self = .correctWeightRecord(record)
        case .sourceDeleted(let recordId):
            self = .sourceDeletedWeightRecord(recordId: recordId)
        }
    }

    public enum Stored: Codable {
        case create(StoredRecord)
        case correct(record: StoredRecord)
        case sourceDeleted(recordId: UUID)
    }

    public struct StoredRecord: Codable {
        let id: UUID
        let kilograms: Double
        let measuredAt: Date
        let timeZoneIdentifier: String
        let version: Int
        let imported: StoredImported?

        public struct StoredImported: Codable {
            let appName: String
            let bundleId: String
            let healthKitSampleId: UUID
            let bodyFat: StoredBodyFat?
        }

        public struct StoredBodyFat: Codable {
            let percentage: Double
            let healthKitSampleId: UUID
        }

        init(_ record: WeightRecord) {
            id = record.id
            kilograms = record.kilograms
            measuredAt = record.instant
            timeZoneIdentifier = record.timeZone.identifier
            version = record.version
            switch record.inputSource {
            case .manual:
                imported = nil
            case .imported(let source):
                imported = StoredImported(
                    appName: source.appName,
                    bundleId: source.bundleId,
                    healthKitSampleId: source.healthKitSampleId,
                    bodyFat: source.bodyFat.map {
                        StoredBodyFat(
                            percentage: $0.percentage, healthKitSampleId: $0.healthKitSampleId)
                    }
                )
            }
        }

        func weightRecord() -> WeightRecord? {
            guard let timeZone = TimeZone(identifier: timeZoneIdentifier) else {
                return nil
            }
            let inputSource: WeightRecord.InputSource =
                if let imported {
                    .imported(
                        WeightRecord.ImportedSource(
                            appName: imported.appName,
                            bundleId: imported.bundleId,
                            healthKitSampleId: imported.healthKitSampleId,
                            bodyFat: imported.bodyFat.map {
                                .init(
                                    percentage: $0.percentage,
                                    healthKitSampleId: $0.healthKitSampleId)
                            }
                        )
                    )
                } else {
                    .manual
                }
            return WeightRecord(
                id: id,
                kilograms: kilograms,
                instant: measuredAt,
                timeZone: timeZone,
                inputSource: inputSource,
                version: version
            )
        }
    }
}

public typealias PendingWeightRecordWrite = Pending<WeightRecordWrite>
