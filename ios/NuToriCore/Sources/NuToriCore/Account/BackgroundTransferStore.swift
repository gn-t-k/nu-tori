public protocol BackgroundTransferStore: Sendable {
    func cancelUploads() async

    func cancelAndDeleteAll() async throws
}
