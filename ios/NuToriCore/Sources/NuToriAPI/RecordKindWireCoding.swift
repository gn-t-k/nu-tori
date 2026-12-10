import Foundation

protocol RecordKindWireCoding: Sendable {
    var kind: Components.Schemas.RecordKindName { get }

    var writes: (any RecordKindWriteWireCoding)? { get }

    func change(_ form: SyncChange.WireForm, recordId: String, record: some Encodable)
        -> SyncChange?

    #if DEBUG
        func wire(of change: SyncChange) -> SyncChange.Wire?
    #endif
}

extension SyncChange {
    enum WireForm: CaseIterable {
        case value
        case deletion
        case absence

        var kindSuffix: String {
            switch self {
            case .value: ""
            case .deletion: "_deletion"
            case .absence: "_absence"
            }
        }
    }
}

extension Encodable {
    func decoded<Payload: Decodable>(as payload: Payload.Type) throws -> Payload {
        try JSONDecoder().decode(payload, from: JSONEncoder().encode(self))
    }
}

extension Date {
    var millisecondsSince1970: Int {
        Int((timeIntervalSince1970 * 1000).rounded())
    }

    init(millisecondsSince1970 milliseconds: Int) {
        self.init(timeIntervalSince1970: Double(milliseconds) / 1000)
    }
}

#if DEBUG
    extension SyncChange {
        struct Wire {
            let form: WireForm?
            let recordId: String
            let record: any Encodable

            static func value(id: UUID, record: some Encodable) -> Wire {
                Wire(form: .value, recordId: id.canonicalString, record: record)
            }

            static func deletion(id: UUID) -> Wire {
                Wire(form: .deletion, recordId: id.canonicalString, record: [String: String]())
            }

            static func deviceOnlyRemoval(id: UUID) -> Wire {
                Wire(form: nil, recordId: id.canonicalString, record: [String: String]())
            }
        }
    }
#endif
