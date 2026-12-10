public import Foundation

public struct HealthAnchor: Sendable, Equatable {
    public let data: Data

    public init(data: Data) {
        self.data = data
    }
}
