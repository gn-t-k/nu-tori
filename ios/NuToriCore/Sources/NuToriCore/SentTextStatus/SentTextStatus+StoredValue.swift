import NuToriAPI

extension SentTextStatus {
    public var storedValue:
        (
            classification: String, replyStatus: String, replyFailureReason: String?,
            replyHaltReason: String?
        )
    {
        let reply = SyncedSentTextStatus.Reply(reply).serverValue
        return (
            SyncedSentTextStatus.Classification(classification).rawValue, reply.status,
            reply.failureReason, reply.haltReason
        )
    }

    public init?(
        storedClassification: String, replyStatus: String, replyFailureReason: String?,
        replyHaltReason: String?
    ) {
        guard
            let classification = SyncedSentTextStatus.Classification(
                rawValue: storedClassification),
            let reply = SyncedSentTextStatus.Reply(
                serverStatus: replyStatus, failureReason: replyFailureReason,
                haltReason: replyHaltReason)
        else {
            return nil
        }
        self.init(classification: Classification(classification), reply: Reply(reply))
    }
}
