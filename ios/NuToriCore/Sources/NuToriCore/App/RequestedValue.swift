public import Observation

@MainActor
@Observable
public final class RequestedValue<Value: Equatable> {
    public private(set) var latest: Value?

    public init() {}

    public func request(_ value: Value, send: @escaping @MainActor (Value) async -> Void) {
        let isSending = latest != nil
        latest = value
        sendLatest = send
        guard !isSending else { return }
        Task {
            while let sending = latest {
                await sendLatest?(sending)
                if latest == sending {
                    latest = nil
                    sendLatest = nil
                }
            }
        }
    }

    @ObservationIgnored private var sendLatest: (@MainActor (Value) async -> Void)?
}
