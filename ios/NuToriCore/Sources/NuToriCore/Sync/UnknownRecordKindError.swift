public enum UnknownRecordKindError: Error, Equatable {
    case notRegistered(RecordKindName)
    case serverOnly(RecordKindName)
}
