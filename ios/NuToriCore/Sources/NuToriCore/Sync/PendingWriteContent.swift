public import Foundation

public enum PendingWriteContent: Codable {
    case create(Record)
    case correct(record: Record)
    case sourceDeleted(recordId: UUID)
    case updateAccountSettings(id: UUID, sendsUsageData: Bool)

    public static func kindName(ofVersion1Content content: Data) -> RecordKindName? {
        try? JSONDecoder().decode(PendingWriteContent.self, from: content).kindName
    }

    var kindName: RecordKindName {
        switch self {
        case .create, .correct, .sourceDeleted: WeightRecordSyncing.kindName
        case .updateAccountSettings: AccountSettingsSyncKind.kindName
        }
    }

    public struct Record: Codable {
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
