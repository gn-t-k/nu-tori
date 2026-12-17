public import Foundation

public struct NewNotice: Sendable, Equatable {
    public let id: UUID
    public let noticeType: SyncedNotice.NoticeType
    public let issuedAt: Date
    public let timeZone: TimeZone

    public init(
        id: UUID,
        noticeType: SyncedNotice.NoticeType,
        issuedAt: Date,
        timeZone: TimeZone
    ) {
        self.id = id
        self.noticeType = noticeType
        self.issuedAt = issuedAt
        self.timeZone = timeZone
    }
}
