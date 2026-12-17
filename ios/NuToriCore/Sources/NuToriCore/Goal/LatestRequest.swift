@MainActor
struct LatestRequest {
    private(set) var task: Task<Void, Never>?

    mutating func invalidate() {
        generation += 1
    }

    mutating func start(_ operation: @escaping @MainActor (_ generation: Int) async -> Void)
        -> Task<Void, Never>
    {
        generation += 1
        let generation = generation
        let task = Task { await operation(generation) }
        self.task = task
        return task
    }

    func isLatest(_ generation: Int) -> Bool {
        generation == self.generation
    }

    mutating func finish(_ task: Task<Void, Never>) {
        if self.task == task {
            self.task = nil
        }
    }

    private var generation = 0
}
