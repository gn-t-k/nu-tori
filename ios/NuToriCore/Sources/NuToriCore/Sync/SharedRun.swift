// 同じ仕事を、走っている1回に乗せるか、走り終えるのを待って新しく走らせる
actor SharedRun<Value: Sendable> {
    func join(_ work: @escaping @Sendable () async throws -> Value) async throws -> Value {
        if let current {
            return try await current.value
        }
        let task = Task {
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

    private var current: Task<Value, any Error>?
}
