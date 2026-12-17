public import Foundation
import NuToriAPI

public enum ImportedWeightRecordId {
    public static func make(healthKitSampleId: UUID) -> UUID {
        NameBasedUUID.version5(
            namespace: namespace, name: healthKitSampleId.canonicalString)
    }

    static let namespace = UUID(uuidString: "8845A3FB-2EB2-4CE0-9086-6EAC6AE6D610")!
}
