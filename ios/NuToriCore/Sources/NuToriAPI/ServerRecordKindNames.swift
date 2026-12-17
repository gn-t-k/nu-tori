import Foundation

public enum ServerRecordKindNames {
    public static var names: Set<String> {
        Set(Components.Schemas.RecordKindName.allCases.map(\.rawValue))
    }
}
