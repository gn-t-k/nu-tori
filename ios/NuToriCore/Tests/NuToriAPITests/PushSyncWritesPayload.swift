import Foundation

@testable import NuToriAPI

typealias PushSyncWritesPayload = Operations.PushSyncWrites.Input.Body.JsonPayload

extension PushSyncWritesPayload {
    init(sentBody: String?) throws {
        self = try JSONDecoder().decode(Self.self, from: Data((sentBody ?? "").utf8))
    }
}
