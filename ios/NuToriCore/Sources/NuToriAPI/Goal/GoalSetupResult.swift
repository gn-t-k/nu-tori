public enum GoalSetupResult<Answer: Sendable & Equatable>: Sendable, Equatable {
    case answered(Answer)
    case badRequest(code: String)
    case unprocessable(code: String)
    case sessionExpired
    case rateLimited
}
