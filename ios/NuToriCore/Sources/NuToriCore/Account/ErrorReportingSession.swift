public protocol ErrorReportingSession: Sendable {
    func identify(accountId: String) async
    func report(_ failure: HandledFailure, cause: FailureCause?) async
    func clearUser() async
}

extension ErrorReportingSession {
    public func report(_ error: any Error, as area: HandledFailure) async {
        guard let failure = HandledFailure.reported(error, as: area) else { return }
        await report(failure, cause: FailureCause(error))
    }

    func reportingCacheSaveFailure<T: Sendable>(_ work: () async throws -> T) async throws -> T {
        do {
            return try await work()
        } catch is CancellationError {
            throw CancellationError()
        } catch {
            await report(error, as: .cacheSave)
            throw error
        }
    }
}
