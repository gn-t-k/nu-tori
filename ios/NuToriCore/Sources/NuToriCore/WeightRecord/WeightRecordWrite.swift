public import Foundation

public enum WeightRecordWrite: PendingWriteBody {
    case createWeightRecord(WeightRecord)
    case correctWeightRecord(WeightRecord)
    case sourceDeletedWeightRecord(recordId: UUID)

    public static var kindName: RecordKindName { WeightRecordSyncing.kindName }

    public var stored: PendingWriteContent {
        switch self {
        case .createWeightRecord(let record):
            .create(PendingWriteContent.Record(record))
        case .correctWeightRecord(let record):
            .correct(record: PendingWriteContent.Record(record))
        case .sourceDeletedWeightRecord(let recordId):
            .sourceDeleted(recordId: recordId)
        }
    }

    public init?(stored: PendingWriteContent) {
        switch stored {
        case .create(let record):
            guard let record = record.weightRecord() else { return nil }
            self = .createWeightRecord(record)
        case .correct(let record):
            guard let record = record.weightRecord() else { return nil }
            self = .correctWeightRecord(record)
        case .sourceDeleted(let recordId):
            self = .sourceDeletedWeightRecord(recordId: recordId)
        case .updateAccountSettings:
            return nil
        }
    }
}

public typealias PendingWeightRecordWrite = Pending<WeightRecordWrite>
