actor SharedRun<Value: Sendable> {
    func join(_ work: @escaping @Sendable () async throws -> Value) async throws -> Value {
        if let current {
            return try await current.value
        }
        let task = Task {
            // 待つ側が起きる前に消す。あとで消すと、startAfterCurrent が終わった回に乗ってしまう
            defer { self.current = nil }
            return try await work()
        }
        current = task
        return try await withTaskCancellationHandler {
            try await task.value
        } onCancel: {
            task.cancel()
        }
    }

    func startAfterCurrent(_ work: @escaping @Sendable () async throws -> Value) async throws
        -> Value
    {
        if let current {
            _ = try? await current.value
        }
        return try await join(work)
    }

    func cancelAndWait() async {
        guard let current else { return }
        current.cancel()
        _ = try? await current.value
    }

    var isRunning: Bool {
        current != nil
    }

    private var current: Task<Value, any Error>?
}
